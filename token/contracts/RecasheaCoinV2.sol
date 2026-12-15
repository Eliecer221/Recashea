// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title Recashea Coin V2
/// @notice ERC-20 con recompensas de minería firmadas por un oráculo EIP-712.
/// @dev El fondo de recompensas vive en el propio contrato. Cada cobro exige un vale
///      firmado por `reportSigner`, con tope por cobro, espera entre cobros, halving y
///      tope anual de emisión.
contract RecasheaCoinV2 is ERC20, Ownable2Step, Pausable, ReentrancyGuard, EIP712 {
    using SafeERC20 for IERC20;

    string private constant TOKEN_NAME = "Recashea Coin";
    string private constant TOKEN_SYMBOL = "RCSHEA";

    uint256 public constant WEIGHT_RELAY = 5;
    uint256 public constant WEIGHT_STORE = 8;
    uint256 public constant WEIGHT_UPTIME = 1;
    uint256 public constant WEIGHT_CALL = 10;
    uint256 public constant WEIGHT_REPUTATION = 3;

    uint256 private constant MAX_UNITS = 1e12;
    uint256 private constant MAX_HALVINGS = 63;
    uint256 private constant YEAR = 365 days;

    bytes32 private constant REPORT_TYPEHASH = keccak256(
        "Report(address user,bytes32 reportHash,uint256 relayUnits,uint256 storeUnits,uint256 uptimeUnits,uint256 callUnits,uint256 reputationUnits,uint256 deadline)"
    );

    address public reportSigner;
    uint256 public immutable startTime;
    uint256 public halvingInterval;
    uint256 public rewardFactor;
    uint256 public annualMintCap;
    uint256 public maxClaim;
    uint256 public claimCooldown;

    uint256 public mintedThisYear;
    uint256 public yearStart;

    mapping(bytes32 => bool) public usedReport;
    mapping(address => uint256) public lastClaim;

    /// @notice El RCSHEA solo sirve para pagar deuda en Recashea y comprar en tiendas afiliadas.
    bool public transfersRestricted = true;
    /// @notice Cuenta administrada que puede mover RCSHEA para operar (no para vender al público).
    address public treasury;
    mapping(bytes32 => bool) public usedReceipt;

    event MiningRewardClaimed(
        address indexed user,
        bytes32 indexed reportHash,
        uint256 amount,
        uint256 halvings
    );
    event ReportSignerChanged(address indexed previousSigner, address indexed newSigner);
    event DebtPaid(address indexed user, uint256 amount, bytes32 indexed receiptId);
    event StorePayment(
        address indexed user,
        address indexed store,
        uint256 amount,
        bytes32 indexed orderId
    );
    event TreasuryChanged(address indexed previousTreasury, address indexed newTreasury);
    event TransfersRestrictedChanged(bool restricted);

    error ExpiredVoucher(uint256 deadline, uint256 now_);
    error VoucherAlreadyUsed(bytes32 reportHash);
    error InvalidSignature(address recovered);
    error RewardExceedsMaxClaim(uint256 reward, uint256 maxClaim_);
    error ClaimTooSoon(uint256 availableAt);
    error AnnualCapReached(uint256 requested, uint256 remaining);
    error RewardPoolExhausted(uint256 reward, uint256 pool);
    error ZeroAddress();
    error UnitsOutOfRange();
    error ProtectedToken();
    error ReceiptAlreadyUsed(bytes32 receiptId);
    error TransfersRestricted();
    error ZeroAmount();

    // --- Guardias anti bot y anti ballena ---
    error TradingClosed();
    error MaxTxExceeded(uint256 amount, uint256 limit);
    error MaxWalletExceeded(uint256 resulting, uint256 limit);
    error BuyTooSoon(uint256 availableAt);
    error ContractBuyer();
    error SellLocked(uint256 unlockAt, uint256 lockedAmount);
    error InvalidGuardrail();

    event PairUpdated(address indexed pair, bool enabled);
    event ExemptUpdated(address indexed account, bool exempt);
    event GuardrailsUpdated(uint16 maxWalletBps, uint16 maxTxBps, uint64 buyCooldown);
    event TradingOpened(uint256 startTime);
    event SellLockApplied(address indexed buyer, uint256 amount, uint256 unlockAt);

    /// @notice Tiempo mínimo que queda bloqueado para vender lo comprado: 20 años.
    uint256 public constant SELL_LOCK = 20 * 365 days;

    uint16 public constant BPS = 10_000;

    uint16 public maxWalletBps = 200;
    uint16 public maxTxBps = 50;
    uint64 public buyCooldown = 60;
    uint256 public tradingStart;

    mapping(address => bool) public isPair;
    mapping(address => bool) public isExempt;
    mapping(address => uint256) public lockedUntil;
    mapping(address => uint256) public lockedAmount;
    mapping(address => uint256) public lastBuy;

    constructor(
        address reportSigner_,
        uint256 initialSupply,
        uint256 halvingInterval_,
        uint256 rewardFactor_,
        uint256 annualMintCap_,
        uint256 maxClaim_,
        uint256 claimCooldown_
    ) ERC20(TOKEN_NAME, TOKEN_SYMBOL) Ownable(msg.sender) EIP712(TOKEN_NAME, "1") {
        if (reportSigner_ == address(0)) revert ZeroAddress();
        if (halvingInterval_ == 0) revert UnitsOutOfRange();

        reportSigner = reportSigner_;
        halvingInterval = halvingInterval_;
        rewardFactor = rewardFactor_;
        annualMintCap = annualMintCap_;
        maxClaim = maxClaim_;
        claimCooldown = claimCooldown_;
        startTime = block.timestamp;
        yearStart = block.timestamp;
        treasury = msg.sender;

        if (initialSupply > 0) {
            _mint(address(this), initialSupply);
        }
    }

    // ---------------------------------------------------------------------
    // Minería
    // ---------------------------------------------------------------------

    /// @notice Cobra una recompensa con un vale firmado por el oráculo.
    function claimMiningReward(
        bytes32 reportHash,
        uint256 relayUnits,
        uint256 storeUnits,
        uint256 uptimeUnits,
        uint256 callUnits,
        uint256 reputationUnits,
        uint256 deadline,
        bytes calldata signature
    ) external nonReentrant whenNotPaused returns (uint256 reward) {
        if (block.timestamp > deadline) revert ExpiredVoucher(deadline, block.timestamp);
        if (usedReport[reportHash]) revert VoucherAlreadyUsed(reportHash);

        bytes32 digest = _hashReport(
            msg.sender,
            reportHash,
            relayUnits,
            storeUnits,
            uptimeUnits,
            callUnits,
            reputationUnits,
            deadline
        );
        address recovered = ECDSA.recover(digest, signature);
        if (recovered != reportSigner) revert InvalidSignature(recovered);

        usedReport[reportHash] = true;

        reward = rewardFor(relayUnits, storeUnits, uptimeUnits, callUnits, reputationUnits);
        if (reward == 0) revert UnitsOutOfRange();
        if (reward > maxClaim) revert RewardExceedsMaxClaim(reward, maxClaim);

        uint256 availableAt = lastClaim[msg.sender] + claimCooldown;
        if (block.timestamp < availableAt) revert ClaimTooSoon(availableAt);

        _rollYear();
        uint256 remaining = annualMintCap > mintedThisYear ? annualMintCap - mintedThisYear : 0;
        if (reward > remaining) revert AnnualCapReached(reward, remaining);

        uint256 pool = balanceOf(address(this));
        if (reward > pool) revert RewardPoolExhausted(reward, pool);

        lastClaim[msg.sender] = block.timestamp;
        mintedThisYear += reward;

        _transfer(address(this), msg.sender, reward);

        emit MiningRewardClaimed(msg.sender, reportHash, reward, currentHalvings());
    }

    /// @notice Recompensa que corresponde a un conjunto de unidades en este bloque.
    function rewardFor(
        uint256 relayUnits,
        uint256 storeUnits,
        uint256 uptimeUnits,
        uint256 callUnits,
        uint256 reputationUnits
    ) public view returns (uint256) {
        uint256 units = relayUnits * WEIGHT_RELAY + storeUnits * WEIGHT_STORE
            + uptimeUnits * WEIGHT_UPTIME + callUnits * WEIGHT_CALL
            + reputationUnits * WEIGHT_REPUTATION;

        if (units > MAX_UNITS) revert UnitsOutOfRange();

        uint256 halvings = currentHalvings();
        if (halvings >= MAX_HALVINGS) return 0;

        return (units * rewardFactor) >> halvings;
    }

    function currentHalvings() public view returns (uint256) {
        return (block.timestamp - startTime) / halvingInterval;
    }

    /// @notice Saldo disponible para recompensas.
    function rewardPool() external view returns (uint256) {
        return balanceOf(address(this));
    }

    // ---------------------------------------------------------------------
    // Uso del token: deuda y tiendas afiliadas
    // ---------------------------------------------------------------------

    /// @notice Aplica RCSHEA al pago de la deuda del usuario. El recibo lo concilia el relé.
    function payDebt(uint256 amount, bytes32 receiptId) external nonReentrant whenNotPaused {
        if (amount == 0) revert ZeroAmount();
        if (usedReceipt[receiptId]) revert ReceiptAlreadyUsed(receiptId);

        usedReceipt[receiptId] = true;
        _burn(msg.sender, amount);

        emit DebtPaid(msg.sender, amount, receiptId);
    }

    /// @notice Aplica RCSHEA a una compra en una tienda afiliada. Queda registrado el comercio.
    function payStore(address store, uint256 amount, bytes32 orderId)
        external
        nonReentrant
        whenNotPaused
    {
        if (store == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        if (usedReceipt[orderId]) revert ReceiptAlreadyUsed(orderId);

        usedReceipt[orderId] = true;
        _burn(msg.sender, amount);

        emit StorePayment(msg.sender, store, amount, orderId);
    }

    /// @notice Saldo que el usuario puede aplicar a deuda o compras.
    function spendableBalance(address user) public view returns (uint256) {
        uint256 saldo = balanceOf(user);
        if (block.timestamp >= lockedUntil[user]) return saldo;
        uint256 bloqueado = lockedAmount[user] > saldo ? saldo : lockedAmount[user];
        return saldo - bloqueado;
    }

    function lockedBalanceOf(address user) external view returns (uint256) {
        if (block.timestamp >= lockedUntil[user]) return 0;
        uint256 bloqueado = lockedAmount[user];
        uint256 saldo = balanceOf(user);
        return bloqueado > saldo ? saldo : bloqueado;
    }

    // ---------------------------------------------------------------------
    // Administración (solo el dueño)
    // ---------------------------------------------------------------------

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function setReportSigner(address newSigner) external onlyOwner {
        if (newSigner == address(0)) revert ZeroAddress();
        emit ReportSignerChanged(reportSigner, newSigner);
        reportSigner = newSigner;
    }

    function setTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert ZeroAddress();
        emit TreasuryChanged(treasury, newTreasury);
        treasury = newTreasury;
    }

    function setTransfersRestricted(bool restricted) external onlyOwner {
        transfersRestricted = restricted;
        emit TransfersRestrictedChanged(restricted);
    }

    function setLimits(
        uint256 maxClaim_,
        uint256 claimCooldown_,
        uint256 annualMintCap_
    ) external onlyOwner {
        maxClaim = maxClaim_;
        claimCooldown = claimCooldown_;
        annualMintCap = annualMintCap_;
    }

    /// @notice Recupera tokens ajenos enviados por error. Nunca el token propio ni el fondo.
    function rescue(address token, address to, uint256 amount) external onlyOwner {
        if (token == address(this)) revert ProtectedToken();
        if (to == address(0)) revert ZeroAddress();
        IERC20(token).safeTransfer(to, amount);
    }

    // ---------------------------------------------------------------------
    // Interno
    // ---------------------------------------------------------------------

    function _hashReport(
        address user,
        bytes32 reportHash,
        uint256 relayUnits,
        uint256 storeUnits,
        uint256 uptimeUnits,
        uint256 callUnits,
        uint256 reputationUnits,
        uint256 deadline
    ) internal view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    REPORT_TYPEHASH,
                    user,
                    reportHash,
                    relayUnits,
                    storeUnits,
                    uptimeUnits,
                    callUnits,
                    reputationUnits,
                    deadline
                )
            )
        );
    }

    /// @dev Bloquea transferencias libres mientras el token sea de uso cerrado.
    function _update(address from, address to, uint256 value) internal override {
        if (transfersRestricted && from != address(0) && to != address(0)) {
            bool permitido = from == address(this) || to == address(this)
                || from == treasury || to == treasury || from == owner() || to == owner();
            if (!permitido) revert TransfersRestricted();
        }

        if (!transfersRestricted && from != address(0) && to != address(0)) {
            if (isPair[from] && !isExempt[to]) {
                _checkBuy(to, value);
                _lockForSell(to, value);
            }
            if (from != address(0) && !isExempt[from] && !isExempt[to] && to != treasury) {
                _checkLockedOut(from, value);
            }
        }

        super._update(from, to, value);
    }

    function _checkBuy(address buyer, uint256 value) internal {
        if (tradingStart == 0 || block.timestamp < tradingStart) revert TradingClosed();
        if (buyer.code.length > 0) revert ContractBuyer();
        if (block.timestamp < lastBuy[buyer] + buyCooldown) revert BuyTooSoon(lastBuy[buyer] + buyCooldown);

        uint256 supply = totalSupply();
        uint256 limitTx = (supply * maxTxBps) / BPS;
        if (value > limitTx) revert MaxTxExceeded(value, limitTx);

        uint256 resultante = balanceOf(buyer) + value;
        uint256 limitWallet = (supply * maxWalletBps) / BPS;
        if (resultante > limitWallet) revert MaxWalletExceeded(resultante, limitWallet);

        lastBuy[buyer] = block.timestamp;
    }

    function _lockForSell(address buyer, uint256 value) internal {
        uint256 hasta = block.timestamp + SELL_LOCK;
        if (hasta > lockedUntil[buyer]) lockedUntil[buyer] = hasta;
        lockedAmount[buyer] += value;
        emit SellLockApplied(buyer, value, lockedUntil[buyer]);
    }

    function _checkLockedOut(address from, uint256 value) internal view {
        if (block.timestamp >= lockedUntil[from]) return;
        uint256 saldo = balanceOf(from);
        uint256 bloqueado = lockedAmount[from] > saldo ? saldo : lockedAmount[from];
        uint256 libre = saldo - bloqueado;
        if (value > libre) revert SellLocked(lockedUntil[from], bloqueado);
    }

    function setPair(address pair, bool enabled) external onlyOwner {
        if (pair == address(0)) revert ZeroAddress();
        isPair[pair] = enabled;
        emit PairUpdated(pair, enabled);
    }

    function setExempt(address account, bool exempt) external onlyOwner {
        if (account == address(0)) revert ZeroAddress();
        isExempt[account] = exempt;
        emit ExemptUpdated(account, exempt);
    }

    /// @notice Abre el comercio. Sin llamar a esta función, nadie puede comprar.
    function openTrading(uint256 start) external onlyOwner {
        if (start == 0) start = block.timestamp;
        tradingStart = start;
        transfersRestricted = false;
        emit TradingOpened(start);
        emit TransfersRestrictedChanged(false);
    }

    /// @notice Límites en puntos básicos. No pueden subir de 10 % de cartera ni 5 % por operación.
    function setGuardrails(uint16 maxWalletBps_, uint16 maxTxBps_, uint64 buyCooldown_)
        external
        onlyOwner
    {
        if (maxWalletBps_ < 10 || maxWalletBps_ > 1_000) revert InvalidGuardrail();
        if (maxTxBps_ < 5 || maxTxBps_ > 500 || maxTxBps_ > maxWalletBps_) revert InvalidGuardrail();
        if (buyCooldown_ > 1 days) revert InvalidGuardrail();

        maxWalletBps = maxWalletBps_;
        maxTxBps = maxTxBps_;
        buyCooldown = buyCooldown_;

        emit GuardrailsUpdated(maxWalletBps_, maxTxBps_, buyCooldown_);
    }

    function _rollYear() internal {
        if (block.timestamp >= yearStart + YEAR) {
            yearStart = block.timestamp;
            mintedThisYear = 0;
        }
    }
}

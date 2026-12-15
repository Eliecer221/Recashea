// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

/// @title Registro de validación de Recashea Coin
/// @notice Deja constancia pública de qué token está validado y qué instituciones lo validaron.
/// @dev El dueño registra el token y designa validadores. Cada validador firma una atestación
///      on-chain. El token se considera validado cuando alcanza el quórum configurado.
contract RecasheaTokenRegistry is Ownable2Step {
    struct TokenRecord {
        address token;
        string name;
        string symbol;
        uint8 decimals;
        uint256 supplyAtRegistration;
        bytes32 auditHash;
        string metadataURI;
        uint256 registeredAt;
        bool revoked;
        bool exists;
    }

    struct Summary {
        TokenRecord record;
        uint256 approved;
        uint256 quorum;
        bool validated;
    }

    struct Attestation {
        bool approved;
        bytes32 reportHash;
        string note;
        uint256 timestamp;
        bool exists;
    }

    address[] public validators;
    mapping(address => bool) public isValidator;

    mapping(address => TokenRecord) private _tokens;
    mapping(address => mapping(address => Attestation)) private _attestations;
    mapping(address => address[]) private _attesters;
    mapping(address => uint256) public approvals;

    address[] private _registered;
    uint256 public requiredAttestations = 2;

    event ValidatorAdded(address indexed validator);
    event ValidatorRemoved(address indexed validator);
    event QuorumChanged(uint256 previousQuorum, uint256 newQuorum);
    event TokenRegistered(address indexed token, string symbol, bytes32 auditHash, string metadataURI);
    event TokenAttested(address indexed token, address indexed validator, bool approved, bytes32 reportHash);
    event TokenRevoked(address indexed token, address indexed by);

    error ZeroAddress();
    error NotValidator();
    error AlreadyValidator();
    error TokenAlreadyRegistered();
    error TokenNotRegistered();
    error NotAContract();
    error InvalidQuorum();
    error AlreadyAttested();

    constructor() Ownable(msg.sender) {}

    // ---------------------------------------------------------------------
    // Validadores
    // ---------------------------------------------------------------------

    function addValidator(address validator) external onlyOwner {
        if (validator == address(0)) revert ZeroAddress();
        if (isValidator[validator]) revert AlreadyValidator();

        isValidator[validator] = true;
        validators.push(validator);

        emit ValidatorAdded(validator);
    }

    function removeValidator(address validator) external onlyOwner {
        if (!isValidator[validator]) revert NotValidator();

        isValidator[validator] = false;
        uint256 total = validators.length;
        for (uint256 i = 0; i < total; i++) {
            if (validators[i] == validator) {
                validators[i] = validators[total - 1];
                validators.pop();
                break;
            }
        }

        emit ValidatorRemoved(validator);
    }

    function validatorCount() external view returns (uint256) {
        return validators.length;
    }

    function setRequiredAttestations(uint256 quorum) external onlyOwner {
        if (quorum == 0 || quorum > validators.length) revert InvalidQuorum();
        emit QuorumChanged(requiredAttestations, quorum);
        requiredAttestations = quorum;
    }

    // ---------------------------------------------------------------------
    // Registro del token
    // ---------------------------------------------------------------------

    /// @notice Registra el token y guarda sus metadatos leídos del propio contrato.
    function registerToken(address token, bytes32 auditHash, string calldata metadataURI)
        external
        onlyOwner
    {
        if (token == address(0)) revert ZeroAddress();
        if (token.code.length == 0) revert NotAContract();
        if (_tokens[token].exists) revert TokenAlreadyRegistered();

        string memory tokenName = "";
        string memory tokenSymbol = "";
        uint8 tokenDecimals = 0;
        uint256 supply = 0;

        try IERC20Metadata(token).name() returns (string memory value) {
            tokenName = value;
        } catch {}

        try IERC20Metadata(token).symbol() returns (string memory value) {
            tokenSymbol = value;
        } catch {}

        try IERC20Metadata(token).decimals() returns (uint8 value) {
            tokenDecimals = value;
        } catch {}

        try IERC20Metadata(token).totalSupply() returns (uint256 value) {
            supply = value;
        } catch {}

        _tokens[token] = TokenRecord({
            token: token,
            name: tokenName,
            symbol: tokenSymbol,
            decimals: tokenDecimals,
            supplyAtRegistration: supply,
            auditHash: auditHash,
            metadataURI: metadataURI,
            registeredAt: block.timestamp,
            revoked: false,
            exists: true
        });
        _registered.push(token);

        emit TokenRegistered(token, tokenSymbol, auditHash, metadataURI);
    }

    /// @notice Atestación de una institución validadora.
    function attest(address token, bool approved, bytes32 reportHash, string calldata note)
        external
    {
        if (!isValidator[msg.sender]) revert NotValidator();
        if (!_tokens[token].exists) revert TokenNotRegistered();
        if (_attestations[token][msg.sender].exists) revert AlreadyAttested();

        _attestations[token][msg.sender] = Attestation({
            approved: approved,
            reportHash: reportHash,
            note: note,
            timestamp: block.timestamp,
            exists: true
        });
        _attesters[token].push(msg.sender);

        if (approved) {
            approvals[token] += 1;
        }

        emit TokenAttested(token, msg.sender, approved, reportHash);
    }

    function revokeAttestation(address token) external {
        if (!isValidator[msg.sender]) revert NotValidator();
        Attestation storage attestation = _attestations[token][msg.sender];
        if (!attestation.exists) revert TokenNotRegistered();

        if (attestation.approved && approvals[token] > 0) {
            approvals[token] -= 1;
        }
        delete _attestations[token][msg.sender];

        emit TokenAttested(token, msg.sender, false, attestation.reportHash);
    }

    /// @notice El dueño puede retirar el token del registro si aparece un riesgo grave.
    function revokeToken(address token) external onlyOwner {
        if (!_tokens[token].exists) revert TokenNotRegistered();
        _tokens[token].revoked = true;
        emit TokenRevoked(token, msg.sender);
    }

    // ---------------------------------------------------------------------
    // Consultas
    // ---------------------------------------------------------------------

    function tokenRecord(address token) external view returns (TokenRecord memory) {
        return _tokens[token];
    }

    function attestationOf(address token, address validator)
        external
        view
        returns (Attestation memory)
    {
        return _attestations[token][validator];
    }

    function attestersOf(address token) external view returns (address[] memory) {
        return _attesters[token];
    }

    function isValidated(address token) public view returns (bool) {
        TokenRecord storage record = _tokens[token];
        return record.exists && !record.revoked && approvals[token] >= requiredAttestations;
    }

    function validationSummary(address token) external view returns (Summary memory) {
        return
            Summary({
                record: _tokens[token],
                approved: approvals[token],
                quorum: requiredAttestations,
                validated: isValidated(token)
            });
    }

    function tokenCount() external view returns (uint256) {
        return _registered.length;
    }

    function tokenAt(uint256 index) external view returns (address) {
        return _registered[index];
    }
}

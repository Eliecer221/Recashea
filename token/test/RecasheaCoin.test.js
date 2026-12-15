const { expect } = require("chai");
const { ethers, network } = require("hardhat");

const DAY = 24 * 60 * 60;
const UNITS = { relayUnits: 1n, storeUnits: 1n, uptimeUnits: 1n, callUnits: 1n, reputationUnits: 1n };
const WEIGHTED_UNITS = 27n; // 5 + 8 + 1 + 10 + 3

const REPORT_TYPES = {
  Report: [
    { name: "user", type: "address" },
    { name: "reportHash", type: "bytes32" },
    { name: "relayUnits", type: "uint256" },
    { name: "storeUnits", type: "uint256" },
    { name: "uptimeUnits", type: "uint256" },
    { name: "callUnits", type: "uint256" },
    { name: "reputationUnits", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

async function domain(contract) {
  return {
    name: "Recashea Coin",
    version: "1",
    chainId: (await ethers.provider.getNetwork()).chainId,
    verifyingContract: await contract.getAddress(),
  };
}

async function voucher(oracle, contract, user, overrides = {}) {
  const block = await ethers.provider.getBlock("latest");
  const value = {
    user,
    reportHash: overrides.reportHash || ethers.id("report-" + Math.random()),
    ...UNITS,
    deadline: overrides.deadline ?? BigInt(block.timestamp + 3600),
    ...overrides,
  };
  const signature = await oracle.signTypedData(await domain(contract), REPORT_TYPES, value);
  return { value, signature };
}

async function deploy(overrides = {}) {
  const [owner, user, oracle, other] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory("RecasheaCoin");
  const args = {
    reportSigner: oracle.address,
    initialSupply: ethers.parseEther("1000000"),
    halvingInterval: 30n * BigInt(DAY),
    rewardFactor: 10n ** 15n,
    annualMintCap: ethers.parseEther("100000"),
    maxClaim: ethers.parseEther("1000"),
    claimCooldown: 60n,
    ...overrides,
  };
  const contract = await Factory.deploy(
    args.reportSigner,
    args.initialSupply,
    args.halvingInterval,
    args.rewardFactor,
    args.annualMintCap,
    args.maxClaim,
    args.claimCooldown
  );
  await contract.waitForDeployment();
  return { contract, owner, user, oracle, other };
}

async function claim(contract, signer, user, overrides = {}) {
  const { value, signature } = await voucher(signer, contract, user.address, overrides);
  return contract
    .connect(user)
    .claimMiningReward(
      value.reportHash,
      value.relayUnits,
      value.storeUnits,
      value.uptimeUnits,
      value.callUnits,
      value.reputationUnits,
      value.deadline,
      signature
    );
}

describe("RecasheaCoin", function () {
  it("despliega con nombre, símbolo, 18 decimales y fondo en el contrato", async () => {
    const { contract, owner } = await deploy();
    expect(await contract.name()).to.equal("Recashea Coin");
    expect(await contract.symbol()).to.equal("RCSHEA");
    expect(await contract.decimals()).to.equal(18n);
    expect(await contract.owner()).to.equal(owner.address);
    expect(await contract.rewardPool()).to.equal(ethers.parseEther("1000000"));
    expect(await contract.reportSigner()).to.not.equal(ethers.ZeroAddress);
  });

  it("paga una recompensa con un vale válido y marca el vale como usado", async () => {
    const { contract, user, oracle } = await deploy();
    const { value, signature } = await voucher(oracle, contract, user.address);

    await expect(
      contract
        .connect(user)
        .claimMiningReward(
          value.reportHash,
          value.relayUnits,
          value.storeUnits,
          value.uptimeUnits,
          value.callUnits,
          value.reputationUnits,
          value.deadline,
          signature
        )
    )
      .to.emit(contract, "MiningRewardClaimed")
      .withArgs(user.address, value.reportHash, WEIGHTED_UNITS * 10n ** 15n, 0n);

    expect(await contract.balanceOf(user.address)).to.equal(WEIGHTED_UNITS * 10n ** 15n);
    expect(await contract.usedReport(value.reportHash)).to.equal(true);
    expect(await contract.lastClaim(user.address)).to.be.greaterThan(0n);
    expect(await contract.rewardPool()).to.equal(
      ethers.parseEther("1000000") - WEIGHTED_UNITS * 10n ** 15n
    );
  });

  it("rechaza un vale firmado por otra clave", async () => {
    const { contract, user, other } = await deploy();
    await expect(claim(contract, other, user)).to.be.revertedWithCustomError(
      contract,
      "InvalidSignature"
    );
  });

  it("rechaza un vale caducado", async () => {
    const { contract, user, oracle } = await deploy();
    const block = await ethers.provider.getBlock("latest");
    const deadline = BigInt(block.timestamp - 1);
    await expect(claim(contract, oracle, user, { deadline })).to.be.revertedWithCustomError(
      contract,
      "ExpiredVoucher"
    );
  });

  it("rechaza repetir el mismo vale (anti-replay)", async () => {
    const { contract, user, oracle } = await deploy();
    const { value, signature } = await voucher(oracle, contract, user.address);
    const args = [
      value.reportHash,
      value.relayUnits,
      value.storeUnits,
      value.uptimeUnits,
      value.callUnits,
      value.reputationUnits,
      value.deadline,
      signature,
    ];
    await contract.connect(user).claimMiningReward(...args);
    await expect(contract.connect(user).claimMiningReward(...args)).to.be.revertedWithCustomError(
      contract,
      "VoucherAlreadyUsed"
    );
  });

  it("respeta el tope por cobro", async () => {
    const { contract, user, oracle } = await deploy({ maxClaim: 1n });
    await expect(claim(contract, oracle, user)).to.be.revertedWithCustomError(
      contract,
      "RewardExceedsMaxClaim"
    );
  });

  it("respeta la espera entre cobros", async () => {
    const { contract, user, oracle } = await deploy({ claimCooldown: 3600n });
    await claim(contract, oracle, user);
    await expect(claim(contract, oracle, user)).to.be.revertedWithCustomError(
      contract,
      "ClaimTooSoon"
    );

    await network.provider.send("evm_increaseTime", [3601]);
    await network.provider.send("evm_mine");
    await expect(claim(contract, oracle, user)).to.emit(contract, "MiningRewardClaimed");
  });

  it("bloquea cobros mientras está en pausa", async () => {
    const { contract, user, oracle } = await deploy();
    await contract.pause();
    await expect(claim(contract, oracle, user)).to.be.revertedWithCustomError(
      contract,
      "EnforcedPause"
    );
    await contract.unpause();
    await expect(claim(contract, oracle, user)).to.emit(contract, "MiningRewardClaimed");
  });

  it("reduce la recompensa a la mitad en cada intervalo de halving", async () => {
    const { contract, user, oracle } = await deploy({
      halvingInterval: BigInt(DAY),
      claimCooldown: 0n,
      maxClaim: ethers.parseEther("1000"),
    });
    const base = WEIGHTED_UNITS * 10n ** 15n;

    await claim(contract, oracle, user);
    expect(await contract.balanceOf(user.address)).to.equal(base);

    await network.provider.send("evm_increaseTime", [DAY]);
    await network.provider.send("evm_mine");
    await claim(contract, oracle, user);
    expect(await contract.balanceOf(user.address)).to.equal(base + base / 2n);
    expect(await contract.currentHalvings()).to.equal(1n);
  });

  it("respeta el tope anual de emisión", async () => {
    const reward = WEIGHTED_UNITS * 10n ** 15n;
    const { contract, user, oracle } = await deploy({
      annualMintCap: reward,
      claimCooldown: 0n,
    });
    await claim(contract, oracle, user);
    await expect(claim(contract, oracle, user)).to.be.revertedWithCustomError(
      contract,
      "AnnualCapReached"
    );
  });

  it("permite rotar el firmante del oráculo", async () => {
    const { contract, user, oracle, other } = await deploy();
    await expect(contract.setReportSigner(other.address))
      .to.emit(contract, "ReportSignerChanged")
      .withArgs(oracle.address, other.address);
    await expect(claim(contract, oracle, user)).to.be.revertedWithCustomError(
      contract,
      "InvalidSignature"
    );
    await expect(claim(contract, other, user)).to.emit(contract, "MiningRewardClaimed");
  });

  it("solo el dueño administra y el rescate protege el token propio", async () => {
    const { contract, user } = await deploy();
    await expect(contract.connect(user).pause()).to.be.revertedWithCustomError(
      contract,
      "OwnableUnauthorizedAccount"
    );
    await expect(
      contract.rescue(await contract.getAddress(), user.address, 1n)
    ).to.be.revertedWithCustomError(contract, "ProtectedToken");
  });

  it("calcula la recompensa según los pesos publicados", async () => {
    const { contract } = await deploy();
    const esperado = WEIGHTED_UNITS * 10n ** 15n;
    expect(await contract.rewardFor(1, 1, 1, 1, 1)).to.equal(esperado);
    expect(await contract.rewardFor(2, 0, 0, 0, 0)).to.equal(10n * 10n ** 15n);
  });

  it("aplica RCSHEA al pago de deuda y quema el saldo", async () => {
    const { contract, user, oracle } = await deploy({ claimCooldown: 0n });
    await claim(contract, oracle, user);
    const saldo = await contract.balanceOf(user.address);
    const recibo = ethers.id("deuda-1");

    await expect(contract.connect(user).payDebt(saldo, recibo))
      .to.emit(contract, "DebtPaid")
      .withArgs(user.address, saldo, recibo);

    expect(await contract.balanceOf(user.address)).to.equal(0n);
    expect(await contract.usedReceipt(recibo)).to.equal(true);
    await expect(contract.connect(user).payDebt(1n, recibo)).to.be.revertedWithCustomError(
      contract,
      "ReceiptAlreadyUsed"
    );
  });

  it("aplica RCSHEA a una compra en tienda afiliada", async () => {
    const { contract, user, oracle, other } = await deploy({ claimCooldown: 0n });
    await claim(contract, oracle, user);
    const saldo = await contract.balanceOf(user.address);
    const pedido = ethers.id("pedido-9084");

    await expect(contract.connect(user).payStore(other.address, saldo, pedido))
      .to.emit(contract, "StorePayment")
      .withArgs(user.address, other.address, saldo, pedido);

    expect(await contract.balanceOf(user.address)).to.equal(0n);
  });

  it("bloquea transferencias libres entre usuarios", async () => {
    const { contract, user, oracle, other } = await deploy({ claimCooldown: 0n });
    await claim(contract, oracle, user);
    const saldo = await contract.balanceOf(user.address);
    expect(await contract.transfersRestricted()).to.equal(true);
    await expect(
      contract.connect(user).transfer(other.address, saldo)
    ).to.be.revertedWithCustomError(contract, "TransfersRestricted");
  });

  it("permite abrir transferencias si el dueño lo decide", async () => {
    const { contract, user, oracle, other } = await deploy({ claimCooldown: 0n });
    await claim(contract, oracle, user);
    const saldo = await contract.balanceOf(user.address);
    await contract.setTransfersRestricted(false);
    await contract.connect(user).transfer(other.address, saldo);
    expect(await contract.balanceOf(other.address)).to.equal(saldo);
  });

  it("fija la tesorería en la cuenta administrada", async () => {
    const { contract, owner, other } = await deploy();
    expect(await contract.treasury()).to.equal(owner.address);
    await expect(contract.setTreasury(other.address))
      .to.emit(contract, "TreasuryChanged")
      .withArgs(owner.address, other.address);
  });
});

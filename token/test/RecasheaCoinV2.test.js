const { expect } = require("chai");
const { ethers, network } = require("hardhat");

const DAY = 24 * 60 * 60;
const SELL_LOCK = 20 * 365 * DAY;
const UNITS = { relayUnits: 1n, storeUnits: 1n, uptimeUnits: 1n, callUnits: 1n, reputationUnits: 1n };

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

async function claim(token, oracle, user) {
  const block = await ethers.provider.getBlock("latest");
  const value = {
    user: user.address,
    reportHash: ethers.id("report-" + Math.random()),
    ...UNITS,
    deadline: BigInt(block.timestamp + 3600),
  };
  const signature = await oracle.signTypedData(await domain(token), REPORT_TYPES, value);
  return token
    .connect(user)
    .claimMiningReward(
      value.reportHash,
      value.relayUnits,
      value.storeUnits,
      value.uptimeUnits,
      value.callUnits,
      value.reputationUnits,
      value.deadline,
      signature,
    );
}

async function deploy() {
  const [owner, buyer, buyer2, store, oracle, liquidez] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory("RecasheaCoinV2");
  const token = await Factory.deploy(
    oracle.address,
    ethers.parseEther("1000000"),
    365n * BigInt(DAY),
    ethers.parseEther("18519"),
    ethers.parseEther("1000000"),
    ethers.parseEther("1000000"),
    0n,
  );
  await token.waitForDeployment();

  // La única salida del fondo es minar: un cobro grande llena la cartera de liquidez.
  await claim(token, oracle, liquidez);
  await token.setPair(liquidez.address, true);

  const Pair = await ethers.getContractFactory("MockPair");
  const bot = await Pair.deploy();

  return { token, bot, owner, buyer, buyer2, store, oracle, liquidez };
}

async function buy(token, liquidez, to, amount) {
  return token.connect(liquidez).transfer(to, amount);
}

describe("RecasheaCoinV2 · anti bot y anti ballena", function () {
  it("nace con bloqueo de venta de 20 años y límites por defecto", async () => {
    const { token } = await deploy();
    expect(await token.SELL_LOCK()).to.equal(BigInt(SELL_LOCK));
    expect(await token.maxWalletBps()).to.equal(200);
    expect(await token.maxTxBps()).to.equal(50);
    expect(await token.buyCooldown()).to.equal(60);
    expect(await token.tradingStart()).to.equal(0);
    expect(await token.transfersRestricted()).to.equal(true);
  });

  it("con el comercio cerrado nadie puede comprar", async () => {
    const { token, buyer, liquidez } = await deploy();
    await expect(buy(token, liquidez, buyer.address, ethers.parseEther("100")))
      .to.be.revertedWithCustomError(token, "TransfersRestricted");
  });

  it("al comprar deja el saldo bloqueado 20 años", async () => {
    const { token, buyer, liquidez } = await deploy();
    await token.openTrading(0);
    await buy(token, liquidez, buyer.address, ethers.parseEther("1000"));

    expect(await token.balanceOf(buyer.address)).to.equal(ethers.parseEther("1000"));
    expect(await token.lockedAmount(buyer.address)).to.equal(ethers.parseEther("1000"));
    expect(await token.spendableBalance(buyer.address)).to.equal(0);

    const block = await ethers.provider.getBlock("latest");
    expect(await token.lockedUntil(buyer.address)).to.equal(BigInt(block.timestamp) + BigInt(SELL_LOCK));
  });

  it("rechaza una compra por encima de 0,5 % del suministro", async () => {
    const { token, buyer, liquidez } = await deploy();
    await token.openTrading(0);
    await expect(buy(token, liquidez, buyer.address, ethers.parseEther("5001")))
      .to.be.revertedWithCustomError(token, "MaxTxExceeded");
    await buy(token, liquidez, buyer.address, ethers.parseEther("5000"));
  });

  it("rechaza acumular más de 2 % del suministro en una cartera", async () => {
    const { token, buyer, liquidez } = await deploy();
    await token.openTrading(0);
    for (let i = 0; i < 4; i++) {
      await buy(token, liquidez, buyer.address, ethers.parseEther("5000"));
      await network.provider.send("evm_increaseTime", [61]);
      await network.provider.send("evm_mine");
    }
    await expect(buy(token, liquidez, buyer.address, ethers.parseEther("1")))
      .to.be.revertedWithCustomError(token, "MaxWalletExceeded");
  });

  it("aplica espera entre compras para frenar bots", async () => {
    const { token, buyer, liquidez } = await deploy();
    await token.openTrading(0);
    await buy(token, liquidez, buyer.address, ethers.parseEther("10"));
    await expect(buy(token, liquidez, buyer.address, ethers.parseEther("10")))
      .to.be.revertedWithCustomError(token, "BuyTooSoon");
    await network.provider.send("evm_increaseTime", [61]);
    await network.provider.send("evm_mine");
    await buy(token, liquidez, buyer.address, ethers.parseEther("10"));
  });

  it("no deja comprar a una dirección con código", async () => {
    const { token, bot, liquidez } = await deploy();
    await token.openTrading(0);
    await expect(buy(token, liquidez, await bot.getAddress(), ethers.parseEther("100")))
      .to.be.revertedWithCustomError(token, "ContractBuyer");
  });

  it("el comprador no puede vender ni transferir lo comprado", async () => {
    const { token, buyer, buyer2, liquidez } = await deploy();
    await token.openTrading(0);
    await buy(token, liquidez, buyer.address, ethers.parseEther("1000"));

    await expect(buy(token, buyer, liquidez.address, ethers.parseEther("1")))
      .to.be.revertedWithCustomError(token, "SellLocked");
    await expect(buy(token, buyer, buyer2.address, ethers.parseEther("1")))
      .to.be.revertedWithCustomError(token, "SellLocked");
  });

  it("sí puede pagar deuda y compras: quema, no vende", async () => {
    const { token, buyer, store, liquidez } = await deploy();
    await token.openTrading(0);
    await buy(token, liquidez, buyer.address, ethers.parseEther("1000"));

    await token.connect(buyer).payDebt(ethers.parseEther("200"), ethers.id("recibo-1"));
    await token.connect(buyer).payStore(store.address, ethers.parseEther("300"), ethers.id("orden-1"));

    expect(await token.balanceOf(buyer.address)).to.equal(ethers.parseEther("500"));
  });

  it("pasados los 20 años puede vender", async () => {
    const { token, buyer, liquidez } = await deploy();
    await token.openTrading(0);
    await buy(token, liquidez, buyer.address, ethers.parseEther("1000"));

    await network.provider.send("evm_increaseTime", [SELL_LOCK + 1]);
    await network.provider.send("evm_mine");

    expect(await token.lockedBalanceOf(buyer.address)).to.equal(0);
    await buy(token, buyer, liquidez.address, ethers.parseEther("1000"));
    expect(await token.balanceOf(buyer.address)).to.equal(0);
  });

  it("las recompensas minadas no quedan bloqueadas", async () => {
    const { token, liquidez } = await deploy();
    expect(await token.balanceOf(liquidez.address)).to.be.greaterThan(0);
    expect(await token.lockedAmount(liquidez.address)).to.equal(0);
    expect(await token.spendableBalance(liquidez.address)).to.equal(
      await token.balanceOf(liquidez.address),
    );
  });

  it("una dirección exenta puede recibir y mover sin bloqueo", async () => {
    const { token, buyer, buyer2, liquidez } = await deploy();
    await token.openTrading(0);
    await token.setExempt(buyer2.address, true);
    await buy(token, liquidez, buyer.address, ethers.parseEther("1000"));
    await buy(token, buyer, buyer2.address, ethers.parseEther("1000"));
    expect(await token.spendableBalance(buyer2.address)).to.equal(ethers.parseEther("1000"));
  });

  it("los límites no se pueden subir por encima del tope duro", async () => {
    const { token } = await deploy();
    await expect(token.setGuardrails(2000, 50, 60))
      .to.be.revertedWithCustomError(token, "InvalidGuardrail");
    await expect(token.setGuardrails(200, 600, 60))
      .to.be.revertedWithCustomError(token, "InvalidGuardrail");
    await expect(token.setGuardrails(100, 200, 60))
      .to.be.revertedWithCustomError(token, "InvalidGuardrail");
    await token.setGuardrails(100, 50, 300);
    expect(await token.maxWalletBps()).to.equal(100);
  });
});

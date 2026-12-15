const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RecasheaTokenRegistry", () => {
  async function deploy() {
    const [owner, validatorA, validatorB, validatorC, other] = await ethers.getSigners();

    const Token = await ethers.getContractFactory("RecasheaCoin");
    const token = await Token.deploy(
      owner.address,
      ethers.parseUnits("1000000", 18),
      365n * 86400n,
      ethers.parseUnits("0.001", 18),
      ethers.parseUnits("100000", 18),
      ethers.parseUnits("1000", 18),
      60n
    );
    await token.waitForDeployment();

    const Registry = await ethers.getContractFactory("RecasheaTokenRegistry");
    const registry = await Registry.deploy();
    await registry.waitForDeployment();

    return { owner, validatorA, validatorB, validatorC, other, token, registry };
  }

  it("registra el token y lee sus metadatos del contrato", async () => {
    const { token, registry } = await deploy();
    const auditHash = ethers.id("auditoria-2026-12");

    await expect(registry.registerToken(await token.getAddress(), auditHash, "ipfs://auditoria"))
      .to.emit(registry, "TokenRegistered");

    const record = await registry.tokenRecord(await token.getAddress());
    expect(record.name).to.equal("Recashea Coin");
    expect(record.symbol).to.equal("RCSHEA");
    expect(record.decimals).to.equal(18);
    expect(record.supplyAtRegistration).to.equal(ethers.parseUnits("1000000", 18));
    expect(record.auditHash).to.equal(auditHash);
    expect(record.exists).to.equal(true);
  });

  it("rechaza registrar dos veces el mismo token y una dirección sin código", async () => {
    const { token, registry, other } = await deploy();
    const direccion = await token.getAddress();
    await registry.registerToken(direccion, ethers.ZeroHash, "");

    await expect(registry.registerToken(direccion, ethers.ZeroHash, "")).to.be.revertedWithCustomError(
      registry,
      "TokenAlreadyRegistered"
    );
    await expect(
      registry.registerToken(other.address, ethers.ZeroHash, "")
    ).to.be.revertedWithCustomError(registry, "NotAContract");
  });

  it("valida solo cuando se alcanza el quórum de instituciones", async () => {
    const { token, registry, validatorA, validatorB, validatorC } = await deploy();
    const direccion = await token.getAddress();

    await registry.addValidator(validatorA.address);
    await registry.addValidator(validatorB.address);
    await registry.addValidator(validatorC.address);
    await registry.registerToken(direccion, ethers.ZeroHash, "");

    expect(await registry.isValidated(direccion)).to.equal(false);

    await registry.connect(validatorA).attest(direccion, true, ethers.id("informe-a"), "sin hallazgos");
    expect(await registry.isValidated(direccion)).to.equal(false);

    await registry.connect(validatorB).attest(direccion, true, ethers.id("informe-b"), "aprobado");
    expect(await registry.isValidated(direccion)).to.equal(true);
    expect(await registry.approvals(direccion)).to.equal(2);
  });

  it("baja la validación si una institución retira su atestación", async () => {
    const { token, registry, validatorA, validatorB } = await deploy();
    const direccion = await token.getAddress();

    await registry.addValidator(validatorA.address);
    await registry.addValidator(validatorB.address);
    await registry.setRequiredAttestations(2);
    await registry.registerToken(direccion, ethers.ZeroHash, "");

    await registry.connect(validatorA).attest(direccion, true, ethers.ZeroHash, "");
    await registry.connect(validatorB).attest(direccion, true, ethers.ZeroHash, "");
    expect(await registry.isValidated(direccion)).to.equal(true);

    await registry.connect(validatorB).revokeAttestation(direccion);
    expect(await registry.isValidated(direccion)).to.equal(false);
  });

  it("solo un validador designado puede atestar", async () => {
    const { token, registry, other } = await deploy();
    const direccion = await token.getAddress();
    await registry.registerToken(direccion, ethers.ZeroHash, "");

    await expect(
      registry.connect(other).attest(direccion, true, ethers.ZeroHash, "")
    ).to.be.revertedWithCustomError(registry, "NotValidator");
  });

  it("no permite atestar dos veces con la misma institución", async () => {
    const { token, registry, validatorA } = await deploy();
    const direccion = await token.getAddress();
    await registry.addValidator(validatorA.address);
    await registry.registerToken(direccion, ethers.ZeroHash, "");

    await registry.connect(validatorA).attest(direccion, true, ethers.ZeroHash, "");
    await expect(
      registry.connect(validatorA).attest(direccion, true, ethers.ZeroHash, "")
    ).to.be.revertedWithCustomError(registry, "AlreadyAttested");
  });

  it("el dueño puede retirar el token y bajar la validación", async () => {
    const { token, registry, validatorA, validatorB } = await deploy();
    const direccion = await token.getAddress();

    await registry.addValidator(validatorA.address);
    await registry.addValidator(validatorB.address);
    await registry.registerToken(direccion, ethers.ZeroHash, "");
    await registry.connect(validatorA).attest(direccion, true, ethers.ZeroHash, "");
    await registry.connect(validatorB).attest(direccion, true, ethers.ZeroHash, "");

    await expect(registry.revokeToken(direccion)).to.emit(registry, "TokenRevoked");
    expect(await registry.isValidated(direccion)).to.equal(false);
  });

  it("no deja fijar un quórum imposible", async () => {
    const { registry, validatorA } = await deploy();
    await registry.addValidator(validatorA.address);

    await expect(registry.setRequiredAttestations(0)).to.be.revertedWithCustomError(
      registry,
      "InvalidQuorum"
    );
    await expect(registry.setRequiredAttestations(5)).to.be.revertedWithCustomError(
      registry,
      "InvalidQuorum"
    );
  });

  it("devuelve el resumen completo de validación", async () => {
    const { token, registry, validatorA, validatorB } = await deploy();
    const direccion = await token.getAddress();
    const auditHash = ethers.id("auditoria");

    await registry.addValidator(validatorA.address);
    await registry.addValidator(validatorB.address);
    await registry.registerToken(direccion, auditHash, "ipfs://informe");
    await registry.connect(validatorA).attest(direccion, true, ethers.ZeroHash, "");
    await registry.connect(validatorB).attest(direccion, true, ethers.ZeroHash, "");

    const resumen = await registry.validationSummary(direccion);
    expect(resumen.record.name).to.equal("Recashea Coin");
    expect(resumen.record.symbol).to.equal("RCSHEA");
    expect(resumen.record.decimals).to.equal(18);
    expect(resumen.approved).to.equal(2);
    expect(resumen.quorum).to.equal(2);
    expect(resumen.record.auditHash).to.equal(auditHash);
    expect(resumen.validated).to.equal(true);
    expect(resumen.record.revoked).to.equal(false);
  });
});

/**
 * Despliega RecasheaCoinV2 desde una wallet desechable y deja la propiedad en manos del dueño.
 *
 * Uso:
 *   DEPLOYER_KEY=0x... OWNER=0xb8AE... node scripts/deploy.js
 *
 * La clave nunca se imprime. Tras desplegar, fija la tesorería en OWNER y transfiere la
 * propiedad (Ownable2Step: el dueño debe aceptarla desde su wallet).
 */
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const ROOT = path.join(__dirname, "..");
const RPC = process.env.RPC || "https://polygon-bor-rpc.publicnode.com";
const CHAIN = Number(process.env.CHAIN_ID || 137);
const KEY = process.env.DEPLOYER_KEY;
const OWNER = process.env.OWNER;

const P = {
  supply: process.env.SUPPLY || "1000000",
  halvingDias: Number(process.env.HALVING_DAYS || 1825),
  factor: process.env.FACTOR || "0.001",
  cap: process.env.CAP || "100000",
  maxClaim: process.env.MAX_CLAIM || "1000",
  cooldown: BigInt(process.env.COOLDOWN || 60),
};

async function main() {
  if (!KEY) throw new Error("Falta DEPLOYER_KEY.");
  if (!ethers.isAddress(OWNER)) throw new Error("Falta OWNER con una dirección válida.");

  const proveedor = new ethers.JsonRpcProvider(RPC, CHAIN, { staticNetwork: true });
  const wallet = new ethers.Wallet(KEY, proveedor);
  const saldo = await proveedor.getBalance(wallet.address);

  console.log(`red        ${CHAIN}`);
  console.log(`firmante   ${wallet.address}`);
  console.log(`saldo      ${ethers.formatEther(saldo)} POL`);
  console.log(`dueño      ${OWNER}`);
  if (saldo < ethers.parseEther("0.05")) throw new Error("Saldo insuficiente para desplegar.");

  const artifact = JSON.parse(fs.readFileSync(path.join(ROOT, "artifacts", "TokenV2.json"), "utf8"));
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);

  console.log("\ndesplegando RecasheaCoinV2…");
  const contrato = await factory.deploy(
    OWNER,
    ethers.parseEther(P.supply),
    BigInt(P.halvingDias) * 86400n,
    ethers.parseUnits(P.factor, 18),
    ethers.parseEther(P.cap),
    ethers.parseEther(P.maxClaim),
    P.cooldown,
  );
  await contrato.waitForDeployment();
  const direccion = await contrato.getAddress();
  console.log(`contrato   ${direccion}`);
  console.log(`tx         ${contrato.deploymentTransaction().hash}`);

  if (wallet.address.toLowerCase() !== OWNER.toLowerCase()) {
    console.log("\nfijando tesorería y transfiriendo propiedad…");
    const tes = await contrato.setTreasury(OWNER);
    await tes.wait();
    console.log(`tesorería  ${OWNER} · tx ${tes.hash}`);

    const tr = await contrato.transferOwnership(OWNER);
    await tr.wait();
    console.log(`propiedad  pendiente de aceptación por ${OWNER} · tx ${tr.hash}`);
  }

  console.log("\nsiguiente paso: verificar el código");
  console.log(
    `ADDRESS=${direccion} ARTIFACT=TokenV2.json CONTRACT=contracts/RecasheaCoinV2.sol:RecasheaCoinV2 POLYGON_API_KEY=$POLYGON_API_KEY node scripts/verify-sources.js`,
  );
}

main().catch((e) => {
  console.error("error:", e.shortMessage || e.message);
  process.exit(1);
});

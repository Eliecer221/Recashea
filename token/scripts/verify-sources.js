/**
 * Verifica el código de un contrato desplegado en Polygonscan y en Sourcify.
 *
 * Uso:
 *   ADDRESS=0x... ARTIFACT=TokenV2.json CONTRACT=contracts/RecasheaCoinV2.sol:RecasheaCoinV2 \
 *   POLYGON_API_KEY=$Apikeypolygon node scripts/verify-sources.js
 *
 * Los argumentos del constructor se sacan de la transacción de creación.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const RPC = process.env.RPC || "https://polygon-bor-rpc.publicnode.com";
const CHAIN = Number(process.env.CHAIN_ID || 137);
const ADDRESS = process.env.ADDRESS;
const ARTIFACT = process.env.ARTIFACT || "TokenV2.json";
const CONTRACT = process.env.CONTRACT || "contracts/RecasheaCoinV2.sol:RecasheaCoinV2";
const KEY = process.env.POLYGON_API_KEY;

const ESTANDAR = {
  "TokenV2.json": "standard-input-v2.json",
  "Token.json": "standard-input.json",
  "Registry.json": "standard-input-registry.json",
};

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function versionSolc(artifact) {
  const crudo = String(artifact.solcVersion || "0.8.24+commit.e11b9ed9");
  const limpio = crudo.split(".Emscripten")[0];
  return limpio.startsWith("v") ? limpio : `v${limpio}`;
}

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const d = await r.json();
  if (d.error) throw new Error(`${method}: ${d.error.message}`);
  return d.result;
}

async function argumentosDeCreacion(bytecode) {
  const url = `https://api.etherscan.io/v2/api?chainid=${CHAIN}`;
  const lista = await fetch(
    `${url}&module=account&action=txlist&address=${ADDRESS}&page=1&offset=1&sort=asc&apikey=${KEY}`,
  ).then((r) => r.json());
  const tx = Array.isArray(lista.result) ? lista.result[0] : null;
  if (!tx || !tx.input) return { hash: null, args: "" };
  return { hash: tx.hash, args: tx.input.replace(/^0x/, "").slice(bytecode.length) };
}

async function verificarPolygonscan(source, artifact, args) {
  const url = `https://api.etherscan.io/v2/api?chainid=${CHAIN}`;
  const form = new URLSearchParams({
    module: "contract",
    action: "verifysourcecode",
    apikey: KEY,
    contractaddress: ADDRESS,
    sourceCode: source,
    codeformat: "solidity-standard-json-input",
    contractname: CONTRACT,
    compilerversion: versionSolc(artifact),
    constructorArguements: args,
    optimizationUsed: "1",
    runs: "200",
    evmversion: "paris",
    licenseType: "3",
  });
  const envio = await fetch(url, { method: "POST", body: form }).then((r) => r.json());
  console.log(`polygonscan  ${envio.status} ${envio.message} ${envio.result}`);

  if (envio.status !== "1") return;

  for (let i = 0; i < 20; i++) {
    await esperar(8000);
    const estado = await fetch(
      `${url}&module=contract&action=checkverifystatus&guid=${envio.result}&apikey=${KEY}`,
    ).then((r) => r.json());
    console.log(`  estado ${estado.result}`);
    if (!String(estado.result).includes("Pending")) break;
  }
}

async function verificarSourcify(std, artifact) {
  const cuerpo = {
    stdJsonInput: { language: "Solidity", sources: std.sources, settings: std.settings },
    compilerVersion: versionSolc(artifact).replace(/^v/, ""),
    contractIdentifier: CONTRACT,
  };
  const envio = await fetch(`https://sourcify.dev/server/v2/verify/${CHAIN}/${ADDRESS}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  const datos = await envio.json().catch(() => ({}));

  if (envio.status !== 202 || !datos.verificationId) {
    console.log(`sourcify     ${envio.status} ${datos.message || datos.customCode || ""}`);
    return;
  }

  for (let i = 0; i < 20; i++) {
    await esperar(6000);
    const d = await fetch(
      `https://sourcify.dev/server/v2/verify/${datos.verificationId}`,
    ).then((r) => r.json());
    if (d.isJobCompleted) {
      console.log(`sourcify     ${d.contract ? d.contract.match : d.error}`);
      break;
    }
  }
}

async function main() {
  if (!ADDRESS) throw new Error("Falta ADDRESS.");

  const artifact = JSON.parse(fs.readFileSync(path.join(ROOT, "artifacts", ARTIFACT), "utf8"));
  const source = fs.readFileSync(path.join(ROOT, "artifacts", ESTANDAR[ARTIFACT]), "utf8");
  const std = JSON.parse(source);
  const bytecode = artifact.bytecode.replace(/^0x/, "");

  const codigo = await rpc("eth_getCode", [ADDRESS, "latest"]);
  if (codigo === "0x") throw new Error(`Sin contrato en ${ADDRESS} (chain ${CHAIN}).`);

  console.log(`contrato     ${ADDRESS} · chain ${CHAIN}`);
  console.log(`artifact     ${ARTIFACT} · ${bytecode.length / 2} bytes de despliegue`);
  console.log(`runtime      ${(codigo.length - 2) / 2} bytes`);

  if (!KEY) {
    console.log("sin POLYGON_API_KEY: se omite Polygonscan");
  } else {
    const { hash, args } = await argumentosDeCreacion(bytecode);
    if (hash) console.log(`creación     ${hash} · ${args.length / 2} bytes de argumentos`);
    await verificarPolygonscan(source, artifact, args);
  }

  await verificarSourcify(std, artifact);
}

main().catch((e) => {
  console.error("error:", e.message);
  process.exit(1);
});

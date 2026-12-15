/**
 * Relé de firmas de Recashea Coin.
 *
 * Firma vales EIP-712 con la clave del oráculo. La clave vive solo aquí, en el servidor.
 * El contrato verifica la firma y paga la recompensa desde su propio fondo.
 *
 * Variables de entorno:
 *   REPORT_SIGNER_KEY   clave privada del oráculo (0x…). Obligatoria.
 *   CONTRACT_ADDRESS    dirección de RecasheaCoin desplegado. Obligatoria.
 *   CHAIN_ID            137 (Polygon) u 80002 (Amoy). Por defecto 80002.
 *   PORT                8080 por defecto.
 *   ALLOWED_ORIGIN      origen permitido para CORS. Por defecto "*".
 */
const http = require("http");
const { ethers } = require("ethers");

const PORT = Number(process.env.PORT || 8080);
const CHAIN_ID = Number(process.env.CHAIN_ID || 80002);
const CONTRACT_ADDRESS = process.env.CONTRACT_ADDRESS || "";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const VALE_SEGUNDOS = 900;
const ESPERA_MS = 60_000;

if (!process.env.REPORT_SIGNER_KEY) {
  console.error("Falta REPORT_SIGNER_KEY. No se firma nada sin la clave del oráculo.");
  process.exit(1);
}
if (!ethers.isAddress(CONTRACT_ADDRESS)) {
  console.error("CONTRACT_ADDRESS vacía o inválida.");
  process.exit(1);
}

const firmante = new ethers.Wallet(process.env.REPORT_SIGNER_KEY);

const DOMINIO = {
  name: "Recashea Coin",
  version: "1",
  chainId: CHAIN_ID,
  verifyingContract: CONTRACT_ADDRESS,
};

const TIPOS = {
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

const ultimoVale = new Map();

function responder(res, codigo, cuerpo) {
  const texto = JSON.stringify(cuerpo);
  res.writeHead(codigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
  });
  res.end(texto);
}

function unidad(valor) {
  const n = Number(valor ?? 0);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.floor(n);
}

async function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let datos = "";
    req.on("data", (trozo) => {
      datos += trozo;
      if (datos.length > 10_000) reject(new Error("Cuerpo demasiado grande"));
    });
    req.on("end", () => {
      try {
        resolve(datos ? JSON.parse(datos) : {});
      } catch (error) {
        reject(new Error("JSON inválido"));
      }
    });
    req.on("error", reject);
  });
}

const servidor = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    responder(res, 204, {});
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/health") {
    responder(res, 200, { ok: true, chainId: CHAIN_ID, contrato: CONTRACT_ADDRESS });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/config") {
    responder(res, 200, {
      signer: firmante.address,
      chainId: CHAIN_ID,
      contrato: CONTRACT_ADDRESS,
      pesos: { relay: 5, store: 8, uptime: 1, call: 10, reputation: 3 },
      valeSegundos: VALE_SEGUNDOS,
      esperaSegundos: ESPERA_MS / 1000,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/report") {
    try {
      const cuerpo = await leerCuerpo(req);
      if (!ethers.isAddress(cuerpo.user)) {
        responder(res, 400, { error: "Dirección de usuario inválida." });
        return;
      }
      const user = ethers.getAddress(cuerpo.user);

      const unidades = {
        relayUnits: unidad(cuerpo.relayUnits),
        storeUnits: unidad(cuerpo.storeUnits),
        uptimeUnits: unidad(cuerpo.uptimeUnits),
        callUnits: unidad(cuerpo.callUnits),
        reputationUnits: unidad(cuerpo.reputationUnits),
      };
      if (Object.values(unidades).some((v) => v === null)) {
        responder(res, 400, { error: "Unidades fuera de rango (0 a 100)." });
        return;
      }

      const ahora = Date.now();
      const previo = ultimoVale.get(user) || 0;
      if (ahora - previo < ESPERA_MS) {
        responder(res, 429, {
          error: "Espera antes de pedir otro vale.",
          faltanSegundos: Math.ceil((ESPERA_MS - (ahora - previo)) / 1000),
        });
        return;
      }

      const nonce = ethers.hexlify(ethers.randomBytes(16));
      const reportHash = ethers.keccak256(
        ethers.solidityPacked(["address", "bytes16", "uint256"], [user, nonce, BigInt(ahora)])
      );
      const deadline = BigInt(Math.floor(ahora / 1000) + VALE_SEGUNDOS);

      const valor = { user, reportHash, ...unidades, deadline };
      const signature = await firmante.signTypedData(DOMINIO, TIPOS, valor);
      ultimoVale.set(user, ahora);

      responder(res, 200, {
        ...valor,
        deadline: deadline.toString(),
        signature,
        signer: firmante.address,
      });
    } catch (error) {
      responder(res, 400, { error: error.message || "Solicitud inválida." });
    }
    return;
  }

  responder(res, 404, { error: "Ruta no encontrada." });
});

servidor.listen(PORT, () => {
  console.log(`Relé de Recashea Coin en :${PORT}`);
  console.log(`Firmante: ${firmante.address}`);
  console.log(`Red: ${CHAIN_ID} · contrato: ${CONTRACT_ADDRESS}`);
});

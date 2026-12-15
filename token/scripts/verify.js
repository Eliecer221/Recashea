/**
 * Verificación completa de Recashea Coin en Polygon.
 *
 * Comprueba bytecode, metadatos, límites, permisos, registro de validación y estado de
 * verificación en Polygonscan (API V2 de Etherscan con chainid=137).
 *
 * Uso:
 *   TOKEN_ADDRESS=0x... REGISTRY_ADDRESS=0x... POLYGON_API_KEY=... node scripts/verify.js
 *
 * Variables:
 *   TOKEN_ADDRESS       obligatoria
 *   REGISTRY_ADDRESS    opcional (valida el registro de instituciones)
 *   POLYGON_API_KEY     opcional; sin clave se omite la parte de Polygonscan
 *   CHAIN_ID            por defecto 137
 *   RPC_URL             por defecto https://polygon-bor-rpc.publicnode.com
 */
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

const ROOT = path.join(__dirname, "..");
const SALIDA = path.join(ROOT, "validation");
const CHAIN_ID = Number(process.env.CHAIN_ID || 137);
const RPC_URL = process.env.RPC_URL || "https://polygon-bor-rpc.publicnode.com";
const API_KEY = process.env.POLYGON_API_KEY || "";
const TOKEN = process.env.TOKEN_ADDRESS || "";
const REGISTRY = process.env.REGISTRY_ADDRESS || "";

const resultados = [];

function anotar(nombre, estado, detalle) {
  resultados.push({ nombre, estado, detalle });
}

async function api(params) {
  const url = new URL("https://api.etherscan.io/v2/api");
  url.searchParams.set("chainid", String(CHAIN_ID));
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  if (API_KEY) url.searchParams.set("apikey", API_KEY);
  const respuesta = await fetch(url);
  const datos = await respuesta.json();
  return datos;
}

function cargarArtifact(nombre) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, "artifacts", nombre), "utf8"));
}

function sufijoMetadata(hex) {
  return hex.slice(-86).toLowerCase();
}

async function leer(fn, defecto = null) {
  try {
    return await fn();
  } catch (_) {
    return defecto;
  }
}

async function main() {
  if (!ethers.isAddress(TOKEN)) {
    console.error("Falta TOKEN_ADDRESS válido.");
    process.exit(1);
  }

  const artifact = cargarArtifact(process.env.ARTIFACT || "Token.json");
  const provider = new ethers.JsonRpcProvider(RPC_URL, CHAIN_ID, { staticNetwork: true });

  // 1. Red y código
  const red = await provider.getNetwork();
  anotar("Red", red.chainId === BigInt(CHAIN_ID) ? "ok" : "fallo", `chainId ${red.chainId}`);

  const codigo = await provider.getCode(TOKEN);
  anotar(
    "Contrato desplegado",
    codigo && codigo !== "0x" ? "ok" : "fallo",
    codigo === "0x" ? "la dirección no tiene bytecode" : `${(codigo.length - 2) / 2} bytes`
  );
  if (codigo === "0x") {
    escribirReporte(null);
    return;
  }

  // 2. Metadatos on-chain
  const token = new ethers.Contract(TOKEN, artifact.abi, provider);
  const nombre = await leer(() => token.name(), "desconocido");
  const simbolo = await leer(() => token.symbol(), "desconocido");
  const decimales = await leer(() => token.decimals(), 0n);
  const suministro = await leer(() => token.totalSupply(), 0n);
  const fondo = await leer(() => token.rewardPool(), 0n);

  anotar("Nombre", nombre === "Recashea Coin" ? "ok" : "fallo", nombre);
  anotar("Símbolo", simbolo === "RCSHEA" ? "ok" : "fallo", simbolo);
  anotar("Decimales", decimales === 18n ? "ok" : "fallo", String(decimales));
  anotar(
    "Suministro inicial",
    suministro > 0n ? "ok" : "fallo",
    `${ethers.formatUnits(suministro, decimales)} ${simbolo}`
  );
  anotar(
    "Fondo de recompensas",
    fondo > 0n ? "ok" : "aviso",
    `${ethers.formatUnits(fondo, decimales)} ${simbolo}`
  );

  // 3. Permisos y parámetros
  const propietario = await leer(() => token.owner(), ethers.ZeroAddress);
  const tesoreria = await leer(() => token.treasury(), ethers.ZeroAddress);
  const oraculo = await leer(() => token.reportSigner(), ethers.ZeroAddress);
  const pausado = await leer(() => token.paused(), null);
  const restringido = await leer(() => token.transfersRestricted(), null);

  anotar(
    "Dueño",
    propietario !== ethers.ZeroAddress ? "ok" : "fallo",
    propietario
  );
  anotar("Tesorería", tesoreria !== ethers.ZeroAddress ? "ok" : "fallo", tesoreria);
  anotar("Firmante del oráculo", oraculo !== ethers.ZeroAddress ? "ok" : "fallo", oraculo);
  anotar("Sin pausa", pausado === false ? "ok" : "aviso", pausado === null ? "no aplica" : pausado ? "pausado" : "activo");
  anotar(
    "Uso cerrado",
    restringido === true ? "ok" : "aviso",
    restringido === null ? "no aplica" : restringido ? "transferencias restringidas" : "transferencias abiertas"
  );

  const topeAnual = await leer(() => token.annualMintCap(), 0n);
  const topeCobro = await leer(() => token.maxClaim(), 0n);
  const espera = await leer(() => token.claimCooldown(), 0n);
  const halving = await leer(() => token.halvingInterval(), 0n);
  const factor = await leer(() => token.rewardFactor(), 0n);

  anotar(
    "Tope anual de emisión",
    topeAnual > 0n ? "ok" : "fallo",
    `${ethers.formatUnits(topeAnual, decimales)} ${simbolo}`
  );
  anotar(
    "Tope por cobro",
    topeCobro <= topeAnual ? "ok" : "fallo",
    `${ethers.formatUnits(topeCobro, decimales)} ${simbolo}`
  );
  anotar("Espera entre cobros", espera >= 0n ? "ok" : "fallo", `${espera} s`);
  anotar("Halving", halving > 0n ? "ok" : "fallo", `${Number(halving) / 86400} días`);
  anotar(
    "Factor de recompensa",
    factor > 0n ? "ok" : "fallo",
    ethers.formatUnits(factor, 18)
  );

  // 4. Bytecode frente al artifact
  const sufijoLocal = sufijoMetadata(artifact.deployedBytecode);
  const sufijoRemoto = sufijoMetadata(codigo);
  anotar(
    "Metadata solc",
    sufijoLocal === sufijoRemoto ? "ok" : "aviso",
    sufijoLocal === sufijoRemoto ? "coincide con el artifact" : "no coincide: revisa el compilador"
  );

  // 5. Polygonscan
  let verificacion = null;
  if (API_KEY) {
    const fuente = await api({
      module: "contract",
      action: "getsourcecode",
      address: TOKEN,
    });
    const dato = Array.isArray(fuente.result) ? fuente.result[0] : null;
    verificacion = dato;
    const verificado = Boolean(dato && dato.SourceCode);
    anotar(
      "Código verificado en Polygonscan",
      verificado ? "ok" : "aviso",
      verificado ? dato.ContractName : "sin verificar"
    );
    if (verificado) {
      anotar(
        "Compilador",
        String(dato.CompilerVersion).includes("0.8.24") ? "ok" : "aviso",
        dato.CompilerVersion
      );
      anotar(
        "Optimizador",
        dato.OptimizationUsed === "1" && dato.Runs === "200" ? "ok" : "aviso",
        `enabled=${dato.OptimizationUsed} runs=${dato.Runs} evm=${dato.EVMVersion}`
      );
      anotar("Proxy", dato.Proxy === "0" ? "ok" : "aviso", `proxy=${dato.Proxy}`);
    }

    const info = await api({
      module: "token",
      action: "tokeninfo",
      contractaddress: TOKEN,
    });
    if (info.status === "1" && Array.isArray(info.result)) {
      const t = info.result[0];
      anotar("Polygonscan reconoce el token", "ok", `${t.tokenName} (${t.symbol})`);
    } else {
      anotar("Polygonscan reconoce el token", "aviso", info.message || "sin datos");
    }
  } else {
    anotar("Polygonscan", "aviso", "sin POLYGON_API_KEY: se omite la consulta");
  }

  // 6. Registro de validación
  let registro = null;
  if (REGISTRY && ethers.isAddress(REGISTRY)) {
    const artifactRegistro = cargarArtifact("Registry.json");
    const contratoRegistro = new ethers.Contract(REGISTRY, artifactRegistro.abi, provider);
    const codigoRegistro = await provider.getCode(REGISTRY);
    anotar(
      "Registro desplegado",
      codigoRegistro !== "0x" ? "ok" : "fallo",
      `${(codigoRegistro.length - 2) / 2} bytes`
    );
    if (codigoRegistro !== "0x") {
      const [validado, aprobaciones, quorum, total] = await Promise.all([
        contratoRegistro.isValidated(TOKEN),
        contratoRegistro.approvals(TOKEN),
        contratoRegistro.requiredAttestations(),
        contratoRegistro.tokenCount(),
      ]);
      registro = { direccion: REGISTRY, validado, aprobaciones: Number(aprobaciones), quorum: Number(quorum), tokens: Number(total) };
      anotar(
        "Validación institucional",
        validado ? "ok" : "aviso",
        `${aprobaciones}/${quorum} atestaciones`
      );
    }
  }

  escribirReporte({ nombre, simbolo, decimales, suministro, fondo, propietario, tesoreria, oraculo, restringido, verificacion, registro });
}

function escribirReporte(datos) {
  const ok = resultados.filter((r) => r.estado === "ok").length;
  const avisos = resultados.filter((r) => r.estado === "aviso").length;
  const fallos = resultados.filter((r) => r.estado === "fallo").length;

  console.log("");
  resultados.forEach((r) => {
    const marca = r.estado === "ok" ? "OK  " : r.estado === "aviso" ? "AVISO" : "FALLO";
    console.log(`${marca.padEnd(6)} ${r.nombre.padEnd(32)} ${r.detalle}`);
  });
  console.log(`\n${ok} correctas · ${avisos} avisos · ${fallos} fallos\n`);

  fs.mkdirSync(SALIDA, { recursive: true });
  const informe = {
    generadoEn: new Date().toISOString(),
    chainId: CHAIN_ID,
    token: TOKEN,
    registro: REGISTRY || null,
    resumen: { ok, avisos, fallos },
    comprobaciones: resultados,
    datos,
  };
  const sinBigInt = (clave, valor) => (typeof valor === "bigint" ? valor.toString() : valor);
  fs.writeFileSync(path.join(SALIDA, "report.json"), JSON.stringify(informe, sinBigInt, 2));

  const filas = resultados
    .map((r) => `| ${r.nombre} | ${r.estado} | ${r.detalle} |`)
    .join("\n");
  const md = `# Reporte de verificación de Recashea Coin

Generado: ${informe.generadoEn}
Red: Polygon (${CHAIN_ID})
Token: ${TOKEN}
Registro: ${REGISTRY || "no indicado"}

Resultado: **${ok} correctas**, ${avisos} avisos, ${fallos} fallos.

| Comprobación | Estado | Detalle |
| --- | --- | --- |
${filas}
`;
  fs.writeFileSync(path.join(SALIDA, "reporte.md"), md);

  if (fallos > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

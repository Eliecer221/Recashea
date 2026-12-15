/**
 * Compila los contratos de Recashea con una versión exacta de solc y deja los artifacts
 * listos para la página de despliegue y para verificar en Polygonscan.
 *
 * Uso: node scripts/compile.js
 */
const fs = require("fs");
const path = require("path");
const solc = require("solc");

const ROOT = path.join(__dirname, "..");
const SOLC_VERSION = "0.8.24";
const DIR_ARTIFACTS = path.join(ROOT, "artifacts");

const CONTRATOS = [
  {
    entrada: "contracts/RecasheaCoin.sol",
    nombre: "RecasheaCoin",
    artifact: "Token.json",
    standard: "standard-input.json",
    metadata: "metadata.json",
  },
  {
    entrada: "contracts/RecasheaCoinV2.sol",
    nombre: "RecasheaCoinV2",
    artifact: "TokenV2.json",
    standard: "standard-input-v2.json",
    metadata: "metadata-v2.json",
  },
  {
    entrada: "contracts/RecasheaTokenRegistry.sol",
    nombre: "RecasheaTokenRegistry",
    artifact: "Registry.json",
    standard: "standard-input-registry.json",
    metadata: "metadata-registry.json",
  },
];

function leerFuente(unit) {
  const local = path.join(ROOT, unit);
  if (fs.existsSync(local)) return fs.readFileSync(local, "utf8");
  const enModulos = path.join(ROOT, "node_modules", unit);
  if (fs.existsSync(enModulos)) return fs.readFileSync(enModulos, "utf8");
  throw new Error(`No se encontró la fuente ${unit}`);
}

function resolverImport(importPath, importador) {
  if (importPath.startsWith(".")) {
    return path.posix.normalize(path.posix.join(path.posix.dirname(importador), importPath));
  }
  return importPath;
}

function recolectarFuentes(entrada) {
  const fuentes = {};
  const cola = [entrada];
  while (cola.length > 0) {
    const unit = cola.shift();
    if (fuentes[unit]) continue;
    const contenido = leerFuente(unit);
    fuentes[unit] = { content: contenido };
    const re = /import\s+(?:[^"';]*from\s+)?["']([^"']+)["']\s*;/g;
    let m;
    while ((m = re.exec(contenido)) !== null) {
      cola.push(resolverImport(m[1], unit));
    }
  }
  return fuentes;
}

function compilar({ entrada, nombre, artifact, standard, metadata }) {
  const input = {
    language: "Solidity",
    sources: recolectarFuentes(entrada),
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
      outputSelection: {
        "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object", "metadata"] },
      },
    },
  };

  const salida = JSON.parse(solc.compile(JSON.stringify(input)));
  const errores = (salida.errors || []).filter((e) => e.severity === "error");
  if (errores.length > 0) {
    errores.forEach((e) => console.error(e.formattedMessage));
    throw new Error(`Compilación fallida con ${errores.length} error(es) en ${nombre}`);
  }

  const compilado = salida.contracts[entrada][nombre];
  const bytecode = "0x" + compilado.evm.bytecode.object;

  if (!bytecode || bytecode.length < 2000) {
    throw new Error(`Bytecode vacío o sospechosamente corto en ${nombre}`);
  }

  fs.mkdirSync(DIR_ARTIFACTS, { recursive: true });
  fs.writeFileSync(
    path.join(DIR_ARTIFACTS, artifact),
    JSON.stringify(
      {
        contractName: nombre,
        sourceName: entrada,
        abi: compilado.abi,
        bytecode,
        deployedBytecode: "0x" + compilado.evm.deployedBytecode.object,
        solcVersion: solc.version(),
        settings: input.settings,
        compiledAt: new Date().toISOString(),
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(DIR_ARTIFACTS, standard),
    JSON.stringify(
      {
        language: "Solidity",
        sources: input.sources,
        settings: { optimizer: input.settings.optimizer, evmVersion: input.settings.evmVersion },
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    path.join(DIR_ARTIFACTS, metadata),
    JSON.stringify(
      {
        solc: solc.version(),
        optimizer: input.settings.optimizer,
        evmVersion: input.settings.evmVersion,
        bytecodeBytes: (bytecode.length - 2) / 2,
        nameCheckedBy: "test de despliegue (name() y symbol())",
      },
      null,
      2
    )
  );

  console.log(`contrato        ${nombre}`);
  console.log(`bytecode        ${(bytecode.length - 2) / 2} bytes`);
  console.log(`artifact        artifacts/${artifact}`);
  console.log(`verificación    artifacts/${standard}`);
  console.log("");
}

function main() {
  const version = solc.version();
  if (!version.startsWith(SOLC_VERSION)) {
    throw new Error(`solc ${version} no coincide con la versión fijada ${SOLC_VERSION}`);
  }

  console.log(`solc            ${version}\n`);
  CONTRATOS.forEach(compilar);
}

main();

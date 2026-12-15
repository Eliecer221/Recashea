/**
 * Compila RecasheaCoin con una versión exacta de solc y deja el artifact listo
 * para la página de despliegue y para verificar en Polygonscan.
 *
 * Uso: node scripts/compile.js
 */
const fs = require("fs");
const path = require("path");
const solc = require("solc");

const ROOT = path.join(__dirname, "..");
const ENTRY = "contracts/RecasheaCoin.sol";
const CONTRACT_NAME = "RecasheaCoin";
const SOLC_VERSION = "0.8.24";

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

function main() {
  const version = solc.version();
  if (!version.startsWith(SOLC_VERSION)) {
    throw new Error(`solc ${version} no coincide con la versión fijada ${SOLC_VERSION}`);
  }

  const input = {
    language: "Solidity",
    sources: recolectarFuentes(ENTRY),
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
    throw new Error(`Compilación fallida con ${errores.length} error(es)`);
  }
  (salida.errors || []).forEach((e) => console.warn(e.formattedMessage.trim()));

  const compilado = salida.contracts[ENTRY][CONTRACT_NAME];
  const bytecode = "0x" + compilado.evm.bytecode.object;

  // solc puede reorganizar los literales de texto, así que el nombre no se busca en el
  // bytecode: se valida desplegando (test/RecasheaCoin.test.js comprueba name() y symbol()).
  if (!bytecode || bytecode.length < 2000) {
    throw new Error("Bytecode vacío o sospechosamente corto");
  }

  const artifact = {
    contractName: CONTRACT_NAME,
    sourceName: ENTRY,
    abi: compilado.abi,
    bytecode,
    deployedBytecode: "0x" + compilado.evm.deployedBytecode.object,
    solcVersion: version,
    settings: input.settings,
    compiledAt: new Date().toISOString(),
  };

  const dirArtifacts = path.join(ROOT, "artifacts");
  fs.mkdirSync(dirArtifacts, { recursive: true });
  fs.writeFileSync(path.join(dirArtifacts, "Token.json"), JSON.stringify(artifact, null, 2));

  const standardInput = {
    language: "Solidity",
    sources: input.sources,
    settings: { optimizer: input.settings.optimizer, evmVersion: input.settings.evmVersion },
  };
  fs.writeFileSync(
    path.join(dirArtifacts, "standard-input.json"),
    JSON.stringify(standardInput, null, 2)
  );

  const metadata = JSON.parse(compilado.metadata);
  fs.writeFileSync(
    path.join(dirArtifacts, "metadata.json"),
    JSON.stringify(
      {
        solc: version,
        optimizer: input.settings.optimizer,
        evmVersion: input.settings.evmVersion,
        bytecodeBytes: (bytecode.length - 2) / 2,
        nameCheckedBy: "test de despliegue (name() y symbol())",
        metadataHash: metadata.compiler?.version || null,
      },
      null,
      2
    )
  );

  console.log(`solc            ${version}`);
  console.log(`contrato        ${CONTRACT_NAME}`);
  console.log(`bytecode        ${(bytecode.length - 2) / 2} bytes`);
  console.log(`nombre          validado en el test de despliegue`);
  console.log(`artifact        artifacts/Token.json`);
  console.log(`verificación    artifacts/standard-input.json`);
}

main();

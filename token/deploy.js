/* Despliegue autoservicio de Recashea Coin. Todo lo firma la wallet del usuario. */
(() => {
  "use strict";

  const REDES = {
    137: {
      nombre: "Polygon",
      hex: "0x89",
      rpc: "https://polygon-bor-rpc.publicnode.com",
      explorador: "https://polygonscan.com",
      moneda: { name: "POL", symbol: "POL", decimals: 18 },
    },
    80002: {
      nombre: "Amoy",
      hex: "0x13882",
      rpc: "https://rpc-amoy.polygon.technology",
      explorador: "https://amoy.polygonscan.com",
      moneda: { name: "POL", symbol: "POL", decimals: 18 },
    },
  };

  const DEFAULTS = {
    inicial: "1000000",
    halving: "1825",
    factor: "0.001",
    "tope-anual": "100000",
    "tope-cobro": "1000",
    espera: "60",
  };

  const $ = (id) => document.getElementById(id);
  const estado = {
    proveedor: null,
    signer: null,
    cuenta: null,
    artifact: null,
    registroArtifact: null,
    despliegue: null,
    registro: null,
  };

  function log(texto, tono = "normal") {
    const caja = $("log");
    const linea = document.createElement("div");
    const hora = new Date().toLocaleTimeString("es-VE", { hour12: false });
    linea.className = tono === "error" ? "text-error" : tono === "ok" ? "text-success" : "text-light-on-surface-variant";
    linea.textContent = `[${hora}] ${texto}`;
    caja.appendChild(linea);
    caja.scrollTop = caja.scrollHeight;
  }

  function marcar(id, texto, tono) {
    const el = $(id);
    el.textContent = texto;
    el.className =
      "text-label-sm px-gutter-md py-gutter-xs rounded-full " +
      (tono === "ok"
        ? "bg-success-container text-on-success-container"
        : tono === "error"
        ? "bg-error-container text-on-error-container"
        : tono === "curso"
        ? "bg-brand-cyan/15 text-brand-cyan"
        : "bg-light-surface-container text-light-on-surface-variant");
  }

  function traducirError(error) {
    const codigo = error?.code ?? error?.info?.error?.code;
    const texto = error?.shortMessage || error?.message || String(error);
    if (codigo === 4001 || /rejected|denied/i.test(texto)) {
      return "Cancelaste la firma en MetaMask.";
    }
    if (codigo === -32002) return "MetaMask ya tiene una solicitud abierta. Ábrela y complétala.";
    if (/insufficient funds/i.test(texto)) return "Saldo insuficiente de POL para pagar el gas.";
    if (/chain|network/i.test(texto)) return "La red de MetaMask no coincide con la elegida.";
    return texto;
  }

  function redActual() {
    return REDES[$("sel-red").value];
  }

  function pintarRed(chainId) {
    const red = REDES[String(chainId)];
    $("badge-red-texto").textContent = red ? red.nombre : `Red ${chainId}`;
    $("badge-red").className =
      "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full text-label-sm " +
      (red ? "bg-success-container text-on-success-container" : "bg-warning-container text-on-warning-container");
  }

  function versionElegida() {
    const selector = $("version");
    return selector ? selector.value : "v1";
  }

  async function cargarArtifact() {
    if (estado.artifact) return estado.artifact;
    const archivo = versionElegida() === "v2" ? "artifacts/TokenV2.json" : "artifacts/Token.json";
    const respuesta = await fetch(archivo, { cache: "no-store" });
    if (!respuesta.ok) throw new Error(`No se pudo cargar ${archivo}`);
    estado.artifact = await respuesta.json();
    return estado.artifact;
  }

  async function cargarRegistro() {
    if (estado.registroArtifact) return estado.registroArtifact;
    const respuesta = await fetch("artifacts/Registry.json", { cache: "no-store" });
    if (!respuesta.ok) throw new Error("No se pudo cargar artifacts/Registry.json");
    estado.registroArtifact = await respuesta.json();
    return estado.registroArtifact;
  }

  async function conectar() {
    if (!window.ethereum) {
      const enlace = `https://metamask.app.link/dapp/${location.host}${location.pathname}`;
      log("No se detectó una wallet inyectada. Abre esta página dentro del navegador de MetaMask.", "error");
      log(`Enlace directo: ${enlace}`);
      window.open(enlace, "_blank", "noopener");
      return;
    }
    try {
      marcar("estado-wallet", "Conectando…", "curso");
      const cuentas = await window.ethereum.request({ method: "eth_requestAccounts" });
      if (!cuentas.length) throw new Error("MetaMask no devolvió ninguna cuenta.");
      estado.proveedor = new ethers.BrowserProvider(window.ethereum);
      estado.signer = await estado.proveedor.getSigner();
      estado.cuenta = cuentas[0];

      const red = await estado.proveedor.getNetwork();
      pintarRed(red.chainId);
      await refrescarSaldo();

      $("cuenta").textContent = estado.cuenta;
      marcar("estado-wallet", "Conectada", "ok");
      $("btn-conectar").textContent = "Wallet conectada";
      log(`Wallet conectada: ${estado.cuenta}`, "ok");
    } catch (error) {
      marcar("estado-wallet", "Error", "error");
      log(traducirError(error), "error");
    }
  }

  async function refrescarSaldo() {
    if (!estado.proveedor || !estado.cuenta) return;
    const saldo = await estado.proveedor.getBalance(estado.cuenta);
    $("saldo").textContent = `${Number(ethers.formatEther(saldo)).toFixed(4)} POL`;
  }

  async function cambiarRed() {
    if (!window.ethereum) return;
    const red = redActual();
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: red.hex }],
      });
    } catch (error) {
      if (error.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: red.hex,
              chainName: `Polygon ${red.nombre}`,
              nativeCurrency: red.moneda,
              rpcUrls: [red.rpc],
              blockExplorerUrls: [red.explorador],
            },
          ],
        });
      } else {
        log(traducirError(error), "error");
        return;
      }
    }
    const net = await estado.proveedor.getNetwork();
    pintarRed(net.chainId);
    await refrescarSaldo();
    log(`Red activa: ${red.nombre} (${red.hex})`, "ok");
  }

  function leerParametros() {
    const inicial = ethers.parseUnits($("inicial").value || "0", 18);
    const halving = BigInt(Math.round(Number($("halving").value) * 86400));
    const factor = ethers.parseUnits($("factor").value || "0", 18);
    const topeAnual = ethers.parseUnits($("tope-anual").value || "0", 18);
    const topeCobro = ethers.parseUnits($("tope-cobro").value || "0", 18);
    const espera = BigInt(Math.round(Number($("espera").value)));
    const oraculo = ($("oraculo").value || "").trim() || estado.cuenta;

    if (!ethers.isAddress(oraculo)) throw new Error("La dirección del oráculo no es válida.");
    if (halving <= 0n) throw new Error("El intervalo de halving debe ser mayor que cero.");
    if (topeAnual <= 0n) throw new Error("El tope anual debe ser mayor que cero.");
    if (topeCobro > topeAnual) throw new Error("El tope por cobro no puede superar el tope anual.");

    return [oraculo, inicial, halving, factor, topeAnual, topeCobro, espera];
  }

  async function desplegar() {
    if (!estado.signer) {
      log("Conecta la wallet antes de desplegar.", "error");
      return;
    }
    const boton = $("btn-desplegar");
    boton.disabled = true;
    try {
      marcar("estado-deploy", "Preparando…", "curso");
      const artifact = await cargarArtifact();
      const args = leerParametros();
      log(`Red de despliegue: ${redActual().nombre}`);
      log(`Parámetros: oráculo ${args[0]}, fondo ${$("inicial").value} RCSHEA, halving ${$("halving").value} días`);

      const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, estado.signer);
      marcar("estado-deploy", "Firmando…", "curso");
      log("Pide la firma en MetaMask…");
      const contrato = await factory.deploy(...args);
      const hash = contrato.deploymentTransaction().hash;
      log(`Transacción enviada: ${hash}`);

      marcar("estado-deploy", "Confirmando…", "curso");
      await contrato.waitForDeployment();
      const direccion = await contrato.getAddress();

      marcar("estado-deploy", "Desplegado", "ok");
      log(`Contrato en ${direccion}`, "ok");
      mostrarResultado(direccion, hash);
      await refrescarSaldo();
    } catch (error) {
      marcar("estado-deploy", "Error", "error");
      log(traducirError(error), "error");
    } finally {
      boton.disabled = false;
    }
  }

  function mostrarResultado(direccion, hash) {
    const red = redActual();
    const chainId = Number($("sel-red").value);
    estado.despliegue = {
      red: red.nombre,
      chainId,
      direccion,
      tx: hash,
      desplegadoEn: new Date().toISOString(),
      parametros: {
        suministroInicial: $("inicial").value,
        halvingDias: $("halving").value,
        factor: $("factor").value,
        topeAnual: $("tope-anual").value,
        topeCobro: $("tope-cobro").value,
        esperaSegundos: $("espera").value,
        oraculo: $("oraculo").value || estado.cuenta,
      },
    };
    localStorage.setItem("rc.coin.deployment", JSON.stringify(estado.despliegue));

    $("resultado").classList.remove("hidden");
    $("dir-contrato").textContent = direccion;
    $("link-tx").textContent = hash;
    $("link-tx").href = `${red.explorador}/tx/${hash}`;
    $("link-explorador").href = `${red.explorador}/address/${direccion}`;
    $("registro").classList.remove("hidden");
    $("validadores").value = estado.cuenta;
    $("resultado").scrollIntoView({ behavior: "smooth", block: "start" });
  }


  async function redDelToken(direccion) {
    try {
      const r = await fetch("deployment.json", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        if (d.token && d.token.toLowerCase() === direccion.toLowerCase() && REDES[d.chainId]) {
          return REDES[d.chainId];
        }
      }
    } catch (_) {}
    return REDES[Number($("sel-red").value)];
  }

  async function leerLimites() {
    const direccion = ($("lim-token").value || "").trim();
    if (!ethers.isAddress(direccion)) {
      log("Escribe la dirección del token.", "error");
      return;
    }
    try {
      marcar("estado-limites", "Leyendo…", "curso");
      const artifact = await cargarArtifact();
      const red = await redDelToken(direccion);
      const proveedor = new ethers.JsonRpcProvider(red.rpc, Number($("sel-red").value), { staticNetwork: true });
      const codigo = await proveedor.getCode(direccion);
      if (codigo === "0x") throw new Error(`Esa dirección no tiene contrato en ${red.nombre}.`);
      const token = new ethers.Contract(direccion, artifact.abi, proveedor);

      const [topeAnual, topeCobro, espera, dueno] = await Promise.all([
        token.annualMintCap(),
        token.maxClaim(),
        token.claimCooldown(),
        token.owner(),
      ]);

      $("lim-tope-anual").value = ethers.formatUnits(topeAnual, 18);
      $("lim-tope-cobro").value = ethers.formatUnits(topeCobro, 18);
      $("lim-espera").value = String(espera);
      $("limites-detalle").textContent = `Dueño ${dueno} · tope anual ${ethers.formatUnits(topeAnual, 18)} · por cobro ${ethers.formatUnits(topeCobro, 18)} · espera ${espera} s`;
      marcar("estado-limites", "Leído", "ok");
      log(`Límites actuales: ${ethers.formatUnits(topeAnual, 18)} al año, ${ethers.formatUnits(topeCobro, 18)} por cobro, ${espera} s de espera.`, "ok");
    } catch (error) {
      marcar("estado-limites", "Error", "error");
      log(traducirError(error), "error");
    }
  }

  async function aplicarLimites() {
    if (!estado.signer) {
      log("Conecta la wallet del dueño antes de cambiar los límites.", "error");
      return;
    }
    const direccion = ($("lim-token").value || "").trim();
    if (!ethers.isAddress(direccion)) {
      log("Escribe la dirección del token.", "error");
      return;
    }
    try {
      marcar("estado-limites", "Firmando…", "curso");
      const artifact = await cargarArtifact();
      const token = new ethers.Contract(direccion, artifact.abi, estado.signer);

      const dueno = await token.owner();
      if (dueno.toLowerCase() !== estado.cuenta.toLowerCase()) {
        throw new Error(`Solo el dueño (${dueno}) puede cambiar los límites.`);
      }

      const topeAnual = ethers.parseUnits(($("lim-tope-anual").value || "").trim(), 18);
      const topeCobro = ethers.parseUnits(($("lim-tope-cobro").value || "").trim(), 18);
      const espera = BigInt(Number($("lim-espera").value || "0"));
      if (topeAnual === 0n || topeCobro === 0n) throw new Error("Los topes no pueden ser cero.");

      const tx = await token.setLimits(topeCobro, espera, topeAnual);
      log(`Transacción enviada: ${tx.hash}`);
      await tx.wait();

      $("limites-detalle").textContent = `Aplicado · tope anual ${ethers.formatUnits(topeAnual, 18)} · por cobro ${ethers.formatUnits(topeCobro, 18)} · espera ${espera} s`;
      marcar("estado-limites", "Aplicado", "ok");
      log("Límites actualizados en el contrato.", "ok");
    } catch (error) {
      marcar("estado-limites", "Error", "error");
      log(traducirError(error), "error");
    }
  }

  async function desplegarRegistro() {
    if (!estado.signer) {
      log("Conecta la wallet antes de desplegar el registro.", "error");
      return;
    }
    try {
      marcar("estado-registro", "Desplegando…", "curso");
      const artifact = await cargarRegistro();
      const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, estado.signer);
      const contrato = await factory.deploy();
      await contrato.waitForDeployment();
      const direccion = await contrato.getAddress();

      estado.registro = direccion;
      localStorage.setItem("rc.coin.registry", direccion);
      $("registro-detalle").textContent = `Registro en ${direccion}`;
      marcar("estado-registro", "Desplegado", "ok");
      log(`Registro de validación en ${direccion}`, "ok");
    } catch (error) {
      marcar("estado-registro", "Error", "error");
      log(traducirError(error), "error");
    }
  }

  async function anotarEnRegistro() {
    if (!estado.registro) {
      log("Despliega el registro primero.", "error");
      return;
    }
    if (!estado.despliegue) {
      log("Despliega el token primero.", "error");
      return;
    }
    try {
      marcar("estado-registro", "Anotando…", "curso");
      const artifact = await cargarRegistro();
      const registro = new ethers.Contract(estado.registro, artifact.abi, estado.signer);

      const validadores = ($("validadores").value || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
      for (const validador of validadores) {
        if (!ethers.isAddress(validador)) throw new Error(`Validador inválido: ${validador}`);
        const yaEs = await registro.isValidator(validador);
        if (!yaEs) {
          const tx = await registro.addValidator(validador);
          await tx.wait();
          log(`Validador agregado: ${validador}`);
        }
      }

      const quorum = Number($("quorum").value || 2);
      if (quorum > 0 && quorum <= validadores.length) {
        const txQ = await registro.setRequiredAttestations(quorum);
        await txQ.wait();
        log(`Quórum fijado en ${quorum}.`);
      }

      const tokenArtifact = await cargarArtifact();
      const huella = ethers.keccak256(ethers.toUtf8Bytes(tokenArtifact.bytecode));
      const auditHash = ethers.keccak256(
        ethers.toUtf8Bytes(`RecasheaCoin|RCSHEA|${estado.despliegue.direccion}|${huella}`)
      );

      const tx = await registro.registerToken(
        estado.despliegue.direccion,
        auditHash,
        `ipfs://recashea-coin/${estado.despliegue.direccion}`
      );
      await tx.wait();

      $("registro-detalle").textContent =
        `Token ${estado.despliegue.direccion} registrado · hash ${auditHash.slice(0, 18)}…`;
      marcar("estado-registro", "Registrado", "ok");
      log(`Token registrado con hash de auditoría ${auditHash}`, "ok");
      log("Falta que cada institución firme su atestación desde su wallet.", "ok");
    } catch (error) {
      marcar("estado-registro", "Error", "error");
      log(traducirError(error), "error");
    }
  }

  async function agregarToken() {
    if (!estado.despliegue) return;
    try {
      await window.ethereum.request({
        method: "wallet_watchAsset",
        params: {
          type: "ERC20",
          options: {
            address: estado.despliegue.direccion,
            symbol: "RCSHEA",
            decimals: 18,
          },
        },
      });
      log("Token agregado a MetaMask.", "ok");
    } catch (error) {
      log(traducirError(error), "error");
    }
  }

  function descargarJson() {
    if (!estado.despliegue) return;
    const blob = new Blob([JSON.stringify(estado.despliegue, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `recashea-coin-${estado.despliegue.chainId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function restablecer() {
    Object.entries(DEFAULTS).forEach(([id, valor]) => ($(id).value = valor));
    $("oraculo").value = "";
    log("Parámetros restablecidos.");
  }

  function restaurarEstado() {
    try {
      const guardado = JSON.parse(localStorage.getItem("rc.coin.deployment") || "null");
      if (guardado && guardado.direccion) {
        estado.despliegue = guardado;
        $("resultado").classList.remove("hidden");
        $("dir-contrato").textContent = guardado.direccion;
        $("registro").classList.remove("hidden");
        if ($("lim-token") && !$("lim-token").value) $("lim-token").value = guardado.direccion;
        log(`Token ya desplegado en ${guardado.direccion}. Puedes continuar con el registro.`, "ok");
      }
    } catch (_) {}

    const registroGuardado = localStorage.getItem("rc.coin.registry");
    if (registroGuardado) {
      estado.registro = registroGuardado;
      $("registro").classList.remove("hidden");
      $("registro-detalle").textContent = `Registro en ${registroGuardado}`;
    }
  }

  function iniciar() {
    $("btn-conectar").addEventListener("click", conectar);
    $("btn-perfil-20").addEventListener("click", () => {
      $("halving").value = "1825";
      $("tope-anual").value = "100000";
      log("Perfil 20 años: halving cada 5 años y tope anual de 100.000. Reparte el 92 % del fondo en 20 años.", "ok");
    });
    $("btn-leer-limites").addEventListener("click", leerLimites);
    $("btn-limites").addEventListener("click", aplicarLimites);
    restaurarEstado();
    $("btn-desplegar").addEventListener("click", desplegar);
    $("btn-watch").addEventListener("click", agregarToken);
    $("btn-json").addEventListener("click", descargarJson);
    $("btn-defaults").addEventListener("click", restablecer);
    $("btn-registro").addEventListener("click", desplegarRegistro);
    $("btn-anotar").addEventListener("click", anotarEnRegistro);
    $("sel-red").addEventListener("change", () => {
      log(`Red seleccionada: ${redActual().nombre}. Se cambiará en MetaMask.`);
      if (estado.proveedor) cambiarRed();
    });

    if (window.ethereum) {
      window.ethereum.on?.("accountsChanged", () => location.reload());
      window.ethereum.on?.("chainChanged", (chainId) => pintarRed(Number(chainId)));
      window.ethereum
        .request({ method: "eth_accounts" })
        .then((cuentas) => {
          if (cuentas.length) conectar();
        })
        .catch(() => {});
    } else {
      log("Sin wallet detectada. Conecta MetaMask para empezar.");
    }
    log("Página lista. Nada se firma hasta que tú lo apruebes.");
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();

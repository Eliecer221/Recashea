/* Consola de lanzamiento: comprueba, despliega y valida. Todo lo firma la wallet. */
(() => {
  "use strict";

  const RED = {
    chainId: 137,
    nombre: "Polygon",
    hex: "0x89",
    rpc: "https://polygon-bor-rpc.publicnode.com",
    explorador: "https://polygonscan.com",
  };

  const LANZAMIENTO = {
    suministro: 1_000_000n * 10n ** 18n,
    halvingDias: 1825,
    factor: 10n ** 15n,
    topeAnual: 100_000n * 10n ** 18n,
    topeCobro: 1_000n * 10n ** 18n,
    espera: 60n,
    carteraBps: 200,
    operacionBps: 50,
    esperaCompra: 60,
    bloqueoVenta: 630_720_000n,
  };

  const $ = (id) => document.getElementById(id);
  const estado = { proveedor: null, signer: null, cuenta: null, artifact: null };

  function log(texto, tono = "normal") {
    const linea = document.createElement("div");
    const hora = new Date().toLocaleTimeString("es-VE", { hour12: false });
    linea.className =
      tono === "error" ? "text-error" : tono === "ok" ? "text-success" : "text-light-on-surface-variant";
    linea.textContent = `[${hora}] ${texto}`;
    $("log").appendChild(linea);
    $("log").scrollTop = $("log").scrollHeight;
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
        ? "bg-light-surface-container-high text-light-on-surface"
        : "bg-light-surface-container text-light-on-surface-variant");
  }

  function fila(ok, nombre, esperado, real) {
    const caja = document.createElement("div");
    caja.className = "flex flex-wrap gap-gutter-sm justify-between border-b border-light-outline-variant py-[2px]";
    const marca = document.createElement("span");
    marca.className = ok ? "text-success" : "text-error";
    marca.textContent = ok ? "OK   " : "FALLO";
    const texto = document.createElement("span");
    texto.className = "grow";
    texto.textContent = `${nombre} · esperado ${esperado} · real ${real}`;
    caja.append(marca, texto);
    return caja;
  }

  let conectando = false;

  async function conectar() {
    if (conectando) return;
    if (!window.ethereum) {
      log("No hay wallet inyectada. Abre esta página dentro del navegador de MetaMask.", "error");
      return;
    }
    conectando = true;
    try {
      const cuentas = await window.ethereum.request({ method: "eth_requestAccounts" });
      if (!cuentas.length) throw new Error("MetaMask no devolvió cuentas.");
      estado.proveedor = new ethers.BrowserProvider(window.ethereum);
      estado.signer = await estado.proveedor.getSigner();
      estado.cuenta = cuentas[0];
      const red = await estado.proveedor.getNetwork();
      marcar("estado-red", `${red.chainId}`, Number(red.chainId) === RED.chainId ? "ok" : "error");
      $("btn-conectar").textContent = "Wallet conectada";
      log(`Wallet ${estado.cuenta} en la red ${red.chainId}.`, "ok");
    } catch (error) {
      log(error.shortMessage || error.message, "error");
    } finally {
      conectando = false;
    }
  }

  async function cargarArtifact() {
    if (estado.artifact) return estado.artifact;
    const r = await fetch("artifacts/TokenV2.json", { cache: "no-store" });
    if (!r.ok) throw new Error("No se pudo cargar artifacts/TokenV2.json");
    estado.artifact = await r.json();
    return estado.artifact;
  }

  async function proveedorLectura() {
    if (estado.proveedor) return estado.proveedor;
    for (const rpc of [RED.rpc, "https://polygon-rpc.com", "https://1rpc.io/matic"]) {
      try {
        const p = new ethers.JsonRpcProvider(rpc, RED.chainId, { staticNetwork: true });
        await p.getBlockNumber();
        return p;
      } catch (_) {
        log(`Nodo ${rpc} no responde, probando el siguiente…`);
      }
    }
    throw new Error("Ningún nodo de Polygon respondió. Conecta la wallet y reintenta.");
  }

  async function revisar() {
    const lista = $("pre-lista");
    lista.textContent = "";
    marcar("estado-pre", "Revisando…", "curso");

    const checks = [];
    checks.push([
      Boolean(estado.signer),
      "Wallet conectada",
      "una cuenta",
      estado.cuenta || "ninguna",
    ]);

    let saldo = 0n;
    let cadena = 0;
    if (estado.proveedor) {
      saldo = await estado.proveedor.getBalance(estado.cuenta);
      cadena = Number((await estado.proveedor.getNetwork()).chainId);
    }
    checks.push([cadena === RED.chainId, "Red", "137", String(cadena)]);
    checks.push([
      saldo >= ethers.parseEther("0.05"),
      "Saldo para gas",
      "≥ 0,05 POL",
      `${ethers.formatEther(saldo)} POL`,
    ]);

    let artifact = null;
    try {
      artifact = await cargarArtifact();
    } catch (error) {
      log(error.message, "error");
    }
    checks.push([Boolean(artifact), "Código compilado", "TokenV2.json", artifact ? "cargado" : "falta"]);

    const entradas = artifact ? artifact.abi.filter((f) => f.type === "constructor")[0] : null;
    checks.push([
      Boolean(entradas && entradas.inputs.length === 7),
      "Constructor",
      "7 argumentos",
      entradas ? String(entradas.inputs.length) : "—",
    ]);

    let todo = true;
    for (const [ok, nombre, esperado, real] of checks) {
      if (!ok) todo = false;
      lista.appendChild(fila(ok, nombre, esperado, real));
    }

    marcar("estado-pre", todo ? "Todo en orden" : "Revisa lo marcado", todo ? "ok" : "error");
    log(todo ? "Comprobación previa superada." : "Hay comprobaciones en rojo.", todo ? "ok" : "error");
  }

  async function desplegar() {
    if (!estado.signer) {
      log("Conecta la wallet primero.", "error");
      return;
    }
    const red = Number((await estado.proveedor.getNetwork()).chainId);
    if (red !== RED.chainId) {
      log(`Estás en la red ${red}. Cambia a Polygon (137) antes de desplegar.`, "error");
      marcar("estado-deploy", "Red incorrecta", "error");
      return;
    }

    try {
      marcar("estado-deploy", "Firmando…", "curso");
      const artifact = await cargarArtifact();
      const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, estado.signer);

      log("Esperando la firma de la wallet…");
      const contrato = await factory.deploy(
        estado.cuenta,
        LANZAMIENTO.suministro,
        BigInt(LANZAMIENTO.halvingDias) * 86400n,
        LANZAMIENTO.factor,
        LANZAMIENTO.topeAnual,
        LANZAMIENTO.topeCobro,
        LANZAMIENTO.espera,
      );
      log(`Transacción enviada: ${contrato.deploymentTransaction().hash}`);
      await contrato.waitForDeployment();

      const direccion = await contrato.getAddress();
      log(`Contrato desplegado en ${direccion}`, "ok");
      marcar("estado-deploy", "Desplegado", "ok");
      $("val-token").value = direccion;
      localStorage.setItem("rc.v2.token", direccion);
      await validar();
    } catch (error) {
      marcar("estado-deploy", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  async function validar() {
    const direccion = ($("val-token").value || "").trim();
    if (!ethers.isAddress(direccion)) {
      log("Escribe una dirección válida para validar.", "error");
      return;
    }

    try {
      marcar("estado-val", "Validando…", "curso");
      const artifact = await cargarArtifact();
      const proveedor = await proveedorLectura();
      const codigo = await proveedor.getCode(direccion);
      if (codigo === "0x") throw new Error("Esa dirección no tiene contrato en Polygon.");

      const t = new ethers.Contract(direccion, artifact.abi, proveedor);
      try {
        await t.SELL_LOCK();
      } catch (_) {
        throw new Error("Ese contrato no es RecasheaCoinV2: no tiene las guardias.");
      }
      const [
        nombre, simbolo, decimales, suministro, enFondo, halving, factor,
        topeAnual, topeCobro, espera, dueno, tesoreria, oraculo,
        restringido, inicio, carteraBps, operacionBps, esperaCompra, bloqueo, fondo,
      ] = await Promise.all([
        t.name(), t.symbol(), t.decimals(), t.totalSupply(), t.balanceOf(direccion),
        t.halvingInterval(), t.rewardFactor(), t.annualMintCap(), t.maxClaim(),
        t.claimCooldown(), t.owner(), t.treasury(), t.reportSigner(),
        t.transfersRestricted(), t.tradingStart(), t.maxWalletBps(), t.maxTxBps(),
        t.buyCooldown(), t.SELL_LOCK(), t.rewardPool(),
      ]);

      const tabla = $("val-tabla");
      tabla.textContent = "";

      const filas = [
        [nombre === "Recashea Coin", "Nombre", "Recashea Coin", nombre],
        [simbolo === "RCSHEA", "Símbolo", "RCSHEA", simbolo],
        [Number(decimales) === 18, "Decimales", "18", String(decimales)],
        [suministro === LANZAMIENTO.suministro, "Suministro", "1.000.000", ethers.formatUnits(suministro, 18)],
        [enFondo === LANZAMIENTO.suministro, "Todo en el fondo", "1.000.000", ethers.formatUnits(enFondo, 18)],
        [fondo === LANZAMIENTO.suministro, "Fondo de recompensas", "1.000.000", ethers.formatUnits(fondo, 18)],
        [halving === BigInt(LANZAMIENTO.halvingDias) * 86400n, "Halving (días)", "1.825", String(Number(halving) / 86400)],
        [factor === LANZAMIENTO.factor, "Factor de recompensa", "0,001", ethers.formatUnits(factor, 18)],
        [topeAnual === LANZAMIENTO.topeAnual, "Tope anual", "100.000", ethers.formatUnits(topeAnual, 18)],
        [topeCobro === LANZAMIENTO.topeCobro, "Tope por cobro", "1.000", ethers.formatUnits(topeCobro, 18)],
        [espera === LANZAMIENTO.espera, "Espera entre cobros", "60", String(espera)],
        [dueno.toLowerCase() === (estado.cuenta || "").toLowerCase(), "Dueño", estado.cuenta || "wallet conectada", dueno],
        [tesoreria.toLowerCase() === dueno.toLowerCase(), "Tesorería", "dueño", tesoreria],
        [oraculo.toLowerCase() === dueno.toLowerCase(), "Oráculo", "dueño", oraculo],
        [restringido === true, "Transferencias restringidas", "true", String(restringido)],
        [inicio === 0n, "Comercio", "cerrado (0)", String(inicio)],
        [Number(carteraBps) === LANZAMIENTO.carteraBps, "Máximo por cartera (bps)", "200", String(carteraBps)],
        [Number(operacionBps) === LANZAMIENTO.operacionBps, "Máximo por operación (bps)", "50", String(operacionBps)],
        [Number(esperaCompra) === LANZAMIENTO.esperaCompra, "Espera entre compras", "60", String(esperaCompra)],
        [bloqueo === LANZAMIENTO.bloqueoVenta, "Bloqueo de venta (s)", "630.720.000", String(bloqueo)],
      ];

      let correctas = 0;
      for (const [ok, nombreFila, esperado, real] of filas) {
        if (ok) correctas++;
        tabla.appendChild(fila(ok, nombreFila, esperado, real));
      }

      const total = filas.length;
      marcar(
        "estado-val",
        `${correctas}/${total} correctas`,
        correctas === total ? "ok" : "error",
      );
      log(`Validación: ${correctas} de ${total} comprobaciones correctas.`, correctas === total ? "ok" : "error");
    } catch (error) {
      marcar("estado-val", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  const guardado = localStorage.getItem("rc.v2.token");
  if (guardado && ethers.isAddress(guardado)) $("val-token").value = guardado;

  $("btn-conectar").addEventListener("click", conectar);
  $("btn-revisar").addEventListener("click", revisar);
  $("btn-desplegar").addEventListener("click", desplegar);
  $("btn-validar").addEventListener("click", validar);
})();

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
  let cfgCache = null;

  async function cargarConfig() {
    if (cfgCache) return cfgCache;
    try {
      const r = await fetch("config.json", { cache: "no-store" });
      cfgCache = r.ok ? await r.json() : {};
    } catch (_) {
      cfgCache = {};
    }
    return cfgCache;
  }

  async function parametros() {
    const e = (await cargarConfig()).expected || {};
    const g = e.guardrails || {};
    const dieciocho = 10n ** 18n;
    return {
      suministro: e.initialSupply ? BigInt(e.initialSupply) * dieciocho : LANZAMIENTO.suministro,
      halvingDias: e.halvingDays ?? LANZAMIENTO.halvingDias,
      factor: e.rewardFactor ? ethers.parseUnits(String(e.rewardFactor), 18) : LANZAMIENTO.factor,
      topeAnual: e.annualMintCap ? BigInt(e.annualMintCap) * dieciocho : LANZAMIENTO.topeAnual,
      topeCobro: e.maxClaim ? BigInt(e.maxClaim) * dieciocho : LANZAMIENTO.topeCobro,
      espera: e.claimCooldown ? BigInt(e.claimCooldown) : LANZAMIENTO.espera,
      carteraBps: g.maxWalletBps ?? LANZAMIENTO.carteraBps,
      operacionBps: g.maxTxBps ?? LANZAMIENTO.operacionBps,
      esperaCompra: g.buyCooldown ?? LANZAMIENTO.esperaCompra,
      bloqueoVenta: g.sellLockSeconds ? BigInt(g.sellLockSeconds) : LANZAMIENTO.bloqueoVenta,
      dueno: e.owner || null,
    };
  }
  const estado = { proveedor: null, signer: null, cuenta: null, artifact: null, registro: null };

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

  async function cargarRegistroArtifact() {
    if (estado.registro) return estado.registro;
    const r = await fetch("artifacts/Registry.json", { cache: "no-store" });
    if (!r.ok) throw new Error("No se pudo cargar artifacts/Registry.json");
    estado.registro = await r.json();
    return estado.registro;
  }

  function pintarRegistro(lineas) {
    const caja = $("reg-detalle");
    caja.textContent = "";
    for (const texto of lineas) {
      const linea = document.createElement("div");
      linea.textContent = texto;
      caja.appendChild(linea);
    }
  }

  async function contratoRegistro(conFirma, direccion) {
    const dir = (direccion || $("reg-registro").value || "").trim();
    if (!ethers.isAddress(dir)) throw new Error("La dirección del registro no es válida.");
    const artifact = await cargarRegistroArtifact();
    const signer = conFirma ? estado.signer : await proveedorLectura();
    if (conFirma && !signer) throw new Error("Conecta la wallet del dueño del registro.");
    return new ethers.Contract(dir, artifact.abi, signer);
  }

  async function consultarRegistro() {
    try {
      marcar("estado-reg", "Consultando…", "curso");
      const r = await contratoRegistro(false);
      const token = ($("reg-token").value || "").trim();
      const [dueno, quorum, anotados, validadores] = await Promise.all([
        r.owner(), r.requiredAttestations(), r.tokenCount(), r.validatorCount(),
      ]);

      const lineas = [
        `dueño del registro  ${dueno}`,
        `tokens anotados     ${anotados}`,
        `validadores         ${validadores}`,
        `quórum exigido      ${quorum}`,
      ];

      if (ethers.isAddress(token)) {
        const [registro, validado, aprobaciones] = await Promise.all([
          r.tokenRecord(token), r.isValidated(token), r.approvals(token),
        ]);
        lineas.push(`token anotado       ${registro.exists ? "sí" : "no"}`);
        lineas.push(`atestaciones        ${aprobaciones}`);
        lineas.push(`validado            ${validado ? "sí" : "no"}`);
      }

      pintarRegistro(lineas);
      marcar("estado-reg", "Consultado", "ok");
    } catch (error) {
      marcar("estado-reg", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  async function revisarValidadores() {
    try {
      const lista = ($("reg-validadores").value || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
      if (!lista.length) throw new Error("Escribe al menos una dirección de validador.");
      marcar("estado-reg", "Revisando…", "curso");

      const p = await proveedorLectura();
      const r = await contratoRegistro(false);
      const dueno = ethers.getAddress(await r.owner());
      const token = ($("reg-token").value || "").trim();
      const lineas = [];
      const vistos = new Set();
      let aptos = 0;

      for (const entrada of lista) {
        if (!ethers.isAddress(entrada)) {
          lineas.push(`${entrada}  ✗ dirección inválida`);
          continue;
        }
        const dir = ethers.getAddress(entrada);
        const problemas = [];
        if (vistos.has(dir)) problemas.push("repetida");
        vistos.add(dir);
        if (dir === dueno) problemas.push("es el dueño del registro");
        if (ethers.isAddress(token) && dir === ethers.getAddress(token)) problemas.push("es el token");

        const [codigo, saldo, yaEs] = await Promise.all([
          p.getCode(dir),
          p.getBalance(dir),
          r.isValidator(dir),
        ]);
        if (codigo !== "0x") problemas.push("es un contrato: no firma desde MetaMask, hace falta multifirma");
        if (saldo < ethers.parseEther("0.02")) problemas.push(`sin POL para gas (${ethers.formatEther(saldo)})`);
        if (yaEs) problemas.push("ya es validador");

        if (!problemas.length) aptos += 1;
        lineas.push(`${dir}  ${problemas.length ? "✗ " + problemas.join(" · ") : "✓ apto"}`);
      }

      lineas.push("");
      lineas.push(`quórum a fijar  ${lista.length} · el contrato rechaza un quórum mayor que el número de validadores`);
      lineas.push(
        aptos === lista.length
          ? "Todo en orden: puedes firmar «Agregar validadores»."
          : "Corrige lo marcado antes de firmar. Cada intento cuesta gas.",
      );
      pintarRegistro(lineas);
      marcar("estado-reg", aptos === lista.length ? "Listos" : "Revisar", aptos === lista.length ? "ok" : "error");
    } catch (error) {
      marcar("estado-reg", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  async function agregarValidadores() {
    try {
      if (!estado.signer) throw new Error("Conecta la wallet del dueño del registro.");
      const lista = ($("reg-validadores").value || "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
      if (!lista.length) throw new Error("Escribe al menos una dirección de validador.");
      marcar("estado-reg", "Firmando…", "curso");
      const r = await contratoRegistro(true);
      for (const validador of lista) {
        if (!ethers.isAddress(validador)) throw new Error(`Validador inválido: ${validador}`);
        if (await r.isValidator(validador)) {
          log(`${validador} ya es validador.`);
          continue;
        }
        const tx = await r.addValidator(validador);
        log(`Transacción ${tx.hash}`);
        await tx.wait();
        log(`Validador agregado: ${validador}`, "ok");
      }
      const quorum = Number($("reg-quorum").value || 0);
      if (quorum > 0) {
        const tx = await r.setRequiredAttestations(quorum);
        await tx.wait();
        log(`Quórum fijado en ${quorum}.`, "ok");
      }
      marcar("estado-reg", "Validadores listos", "ok");
      await consultarRegistro();
    } catch (error) {
      marcar("estado-reg", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  async function anotarEnRegistro() {
    try {
      if (!estado.signer) throw new Error("Conecta la wallet del dueño del registro.");
      const token = ($("reg-token").value || "").trim();
      if (!ethers.isAddress(token)) throw new Error("La dirección del token no es válida.");
      marcar("estado-reg", "Firmando…", "curso");
      const artifact = await cargarArtifact();
      const r = await contratoRegistro(true);
      if ((await r.tokenRecord(token)).exists) {
        log("Ese token ya está anotado.", "ok");
        await consultarRegistro();
        return;
      }
      const huella = ethers.keccak256(ethers.toUtf8Bytes(artifact.bytecode));
      const auditHash = ethers.keccak256(
        ethers.toUtf8Bytes(`${artifact.contractName || "RecasheaCoin"}|RCSHEA|${token}|${huella}`),
      );
      const tx = await r.registerToken(token, auditHash, `ipfs://recashea-coin/${token}`);
      log(`Transacción ${tx.hash}`);
      await tx.wait();
      log(`Token anotado con hash ${auditHash}`, "ok");
      marcar("estado-reg", "Anotado", "ok");
      await consultarRegistro();
    } catch (error) {
      marcar("estado-reg", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  function pintarAtestacion(lineas) {
    const caja = $("at-detalle");
    caja.textContent = "";
    for (const texto of lineas) {
      const linea = document.createElement("div");
      linea.textContent = texto;
      caja.appendChild(linea);
    }
  }

  async function comprobarValidador() {
    try {
      if (!estado.signer) {
        marcar("estado-atest", "Conecta la wallet", "curso");
        log("Conecta la wallet que va a atestiguar.");
        return;
      }
      const token = ($("at-token").value || "").trim();
      if (!ethers.isAddress(token)) throw new Error("La dirección del token no es válida.");
      marcar("estado-atest", "Comprobando…", "curso");

      const r = await contratoRegistro(true, $("at-registro").value);
      const [esValidador, registro, aprobaciones, quorum, validado, atestacion] = await Promise.all([
        r.isValidator(estado.cuenta),
        r.tokenRecord(token),
        r.approvals(token),
        r.requiredAttestations(),
        r.isValidated(token),
        r.attestationOf(token, estado.cuenta),
      ]);

      const lineas = [
        `mi wallet           ${estado.cuenta}`,
        `soy validador       ${esValidador ? "sí" : "no"}`,
        `token anotado       ${registro.exists ? "sí" : "no"}`,
        `hash anotado        ${registro.exists ? registro.auditHash : "—"}`,
        `atestaciones        ${aprobaciones} de ${quorum}`,
        `validado            ${validado ? "sí" : "no"}`,
        `mi atestación       ${atestacion.exists ? (atestacion.approved ? "a favor" : "en contra") : "ninguna"}`,
      ];
      if (atestacion.exists) {
        lineas.push(`  fecha             ${new Date(Number(atestacion.timestamp) * 1000).toISOString()}`);
        lineas.push(`  nota              ${atestacion.note || "—"}`);
      }
      if (!esValidador) {
        lineas.push("");
        lineas.push("El dueño tiene que agregar esta dirección con «Agregar validadores» antes de firmar.");
      }
      pintarAtestacion(lineas);
      marcar("estado-atest", esValidador ? "Puede atestiguar" : "No es validador", esValidador ? "ok" : "error");
    } catch (error) {
      marcar("estado-atest", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  async function atestiguar() {
    try {
      if (!estado.signer) throw new Error("Conecta la wallet del validador.");
      const token = ($("at-token").value || "").trim();
      if (!ethers.isAddress(token)) throw new Error("La dirección del token no es válida.");
      const r = await contratoRegistro(true, $("at-registro").value);
      const registro = await r.tokenRecord(token);
      if (!registro.exists) throw new Error("Ese token no está anotado en el registro.");

      const nota = ($("at-nota").value || "Revisado contra el código publicado").trim().slice(0, 120);
      marcar("estado-atest", "Firmando…", "curso");
      const tx = await r.attest(token, true, registro.auditHash, nota);
      log(`Transacción ${tx.hash}`);
      await tx.wait();
      log("Atestación registrada a favor.", "ok");
      marcar("estado-atest", "Atestiguado", "ok");
      await comprobarValidador();
    } catch (error) {
      marcar("estado-atest", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
  }

  async function revocarAtestacion() {
    try {
      if (!estado.signer) throw new Error("Conecta la wallet del validador.");
      const token = ($("at-token").value || "").trim();
      if (!ethers.isAddress(token)) throw new Error("La dirección del token no es válida.");
      const r = await contratoRegistro(true, $("at-registro").value);
      marcar("estado-atest", "Firmando…", "curso");
      const tx = await r.revokeAttestation(token);
      log(`Transacción ${tx.hash}`);
      await tx.wait();
      log("Atestación revocada.", "ok");
      marcar("estado-atest", "Revocada", "ok");
      await comprobarValidador();
    } catch (error) {
      marcar("estado-atest", "Error", "error");
      log(error.shortMessage || error.message, "error");
    }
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
      const p = await parametros();
      const contrato = await factory.deploy(
        estado.cuenta,
        p.suministro,
        BigInt(p.halvingDias) * 86400n,
        p.factor,
        p.topeAnual,
        p.topeCobro,
        p.espera,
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

      const p = await parametros();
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
        [suministro === p.suministro, "Suministro", "1.000.000", ethers.formatUnits(suministro, 18)],
        [enFondo === p.suministro, "Todo en el fondo", "1.000.000", ethers.formatUnits(enFondo, 18)],
        [fondo === p.suministro, "Fondo de recompensas", "1.000.000", ethers.formatUnits(fondo, 18)],
        [halving === BigInt(p.halvingDias) * 86400n, "Halving (días)", String(p.halvingDias), String(Number(halving) / 86400)],
        [factor === p.factor, "Factor de recompensa", "0,001", ethers.formatUnits(factor, 18)],
        [topeAnual === p.topeAnual, "Tope anual", String(p.topeAnual / 10n ** 18n), ethers.formatUnits(topeAnual, 18)],
        [topeCobro === p.topeCobro, "Tope por cobro", String(p.topeCobro / 10n ** 18n), ethers.formatUnits(topeCobro, 18)],
        [espera === p.espera, "Espera entre cobros", "60", String(espera)],
        [dueno.toLowerCase() === String(p.dueno || estado.cuenta || "").toLowerCase(), "Dueño", p.dueno || estado.cuenta || "wallet conectada", dueno],
        [tesoreria.toLowerCase() === dueno.toLowerCase(), "Tesorería", "dueño", tesoreria],
        [oraculo.toLowerCase() === dueno.toLowerCase(), "Oráculo", "dueño", oraculo],
        [restringido === true, "Transferencias restringidas", "true", String(restringido)],
        [inicio === 0n, "Comercio", "cerrado (0)", String(inicio)],
        [Number(carteraBps) === p.carteraBps, "Máximo por cartera (bps)", "200", String(carteraBps)],
        [Number(operacionBps) === p.operacionBps, "Máximo por operación (bps)", "50", String(operacionBps)],
        [Number(esperaCompra) === p.esperaCompra, "Espera entre compras", "60", String(esperaCompra)],
        [bloqueo === p.bloqueoVenta, "Bloqueo de venta (s)", String(p.bloqueoVenta), String(bloqueo)],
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

  fetch("config.json", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : {}))
    .then((cfg) => {
      if (cfg.token && ethers.isAddress(cfg.token)) {
        if (!$("val-token").value) $("val-token").value = cfg.token;
        $("reg-token").value = $("val-token").value || cfg.token;
      }
      if (cfg.registry && ethers.isAddress(cfg.registry)) {
        $("reg-registro").value = cfg.registry;
        $("at-registro").value = cfg.registry;
      }
      if (!$("at-token").value) $("at-token").value = cfg.token || $("reg-token").value;
    })
    .catch(() => {});

  $("btn-conectar").addEventListener("click", conectar);
  $("btn-revisar").addEventListener("click", revisar);
  $("btn-desplegar").addEventListener("click", desplegar);
  $("btn-validar").addEventListener("click", validar);
  $("btn-reg-consultar").addEventListener("click", consultarRegistro);
  $("btn-reg-revisar-validadores").addEventListener("click", revisarValidadores);
  $("btn-reg-validadores").addEventListener("click", agregarValidadores);
  $("btn-reg-anotar").addEventListener("click", anotarEnRegistro);
  $("btn-at-comprobar").addEventListener("click", comprobarValidador);
  $("btn-at-firmar").addEventListener("click", atestiguar);
  $("btn-at-revocar").addEventListener("click", revocarAtestacion);
})();

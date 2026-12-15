/* Verificación en vivo de Recashea Coin sin claves ni backend. */
(() => {
  "use strict";

  const RPC = "https://polygon-bor-rpc.publicnode.com";
  const CHAIN_ID = 137;
  const $ = (id) => document.getElementById(id);

  let artifact = null;
  let registryArtifact = null;
  let ajustes = null;

  async function cargarConfig() {
    if (ajustes) return ajustes;
    try {
      const r = await fetch("config.json", { cache: "no-store" });
      ajustes = r.ok ? await r.json() : {};
    } catch (_) {
      ajustes = {};
    }
    return ajustes;
  }

  async function cargarArtifacts() {
    if (!artifact) {
      const cfg = await cargarConfig();
      const r = await fetch(cfg.artifact || "artifacts/Token.json", { cache: "no-store" });
      if (!r.ok) throw new Error("No se pudo cargar el ABI del token.");
      artifact = await r.json();
    }
    if (!registryArtifact) {
      try {
        const r = await fetch("artifacts/Registry.json", { cache: "no-store" });
        if (r.ok) registryArtifact = await r.json();
      } catch (_) {}
    }
  }

  function fila(nombre, estado, detalle) {
    const colores = {
      ok: "bg-success-container text-on-success-container",
      aviso: "bg-warning-container text-on-warning-container",
      fallo: "bg-error-container text-on-error-container",
    };
    const icono = estado === "ok" ? "check_circle" : estado === "aviso" ? "error" : "cancel";
    const div = document.createElement("div");
    div.className = "flex items-start gap-gutter-md py-gutter-sm";
    div.innerHTML = `
      <span class="shrink-0 w-6 h-6 rounded-full grid place-items-center ${colores[estado]}">
        <span class="material-symbols-outlined text-[14px]" aria-hidden="true">${icono}</span>
      </span>
      <span class="font-label text-label-lg text-light-on-surface min-w-[190px]">${nombre}</span>
      <span class="text-body-sm text-light-on-surface-variant break-all">${detalle}</span>`;
    return div;
  }

  async function leer(fn, defecto = null) {
    try {
      return await fn();
    } catch (_) {
      return defecto;
    }
  }

  async function verificar() {
    const direccion = ($("token").value || "").trim();
    const registro = ($("registro").value || "").trim();

    if (!ethers.isAddress(direccion)) {
      alert("La dirección del token no es válida.");
      return;
    }

    localStorage.setItem("rc.coin.token", direccion);
    if (registro) localStorage.setItem("rc.coin.registry", registro);

    $("btn-verificar").disabled = true;
    $("lista").innerHTML = "";
    $("resumen").textContent = "Consultando…";
    $("resumen").className = "text-label-sm px-gutter-md py-gutter-xs rounded-full bg-brand-cyan/15 text-brand-cyan";

    const resultados = [];
    const anotar = (nombre, estado, detalle) => resultados.push({ nombre, estado, detalle });

    try {
      await cargarArtifacts();
      const provider = new ethers.JsonRpcProvider(RPC, CHAIN_ID, { staticNetwork: true });

      const red = await provider.getNetwork();
      anotar("Red", red.chainId === BigInt(CHAIN_ID) ? "ok" : "fallo", `chainId ${red.chainId}`);

      const codigo = await provider.getCode(direccion);
      anotar(
        "Contrato desplegado",
        codigo === "0x" ? "fallo" : "ok",
        codigo === "0x" ? "la dirección no tiene bytecode" : `${(codigo.length - 2) / 2} bytes`
      );
      if (codigo === "0x") {
        pintar(resultados);
        return;
      }

      const token = new ethers.Contract(direccion, artifact.abi, provider);

      const nombre = await leer(() => token.name(), "desconocido");
      const simbolo = await leer(() => token.symbol(), "desconocido");
      const decimales = await leer(() => token.decimals(), 0n);
      const suministro = await leer(() => token.totalSupply(), 0n);
      const fondo = await leer(() => token.rewardPool(), 0n);
      const dueno = await leer(() => token.owner(), ethers.ZeroAddress);
      const tesoreria = await leer(() => token.treasury(), ethers.ZeroAddress);
      const oraculo = await leer(() => token.reportSigner(), ethers.ZeroAddress);
      const pausado = await leer(() => token.paused(), null);
      const restringido = await leer(() => token.transfersRestricted(), null);
      const topeAnual = await leer(() => token.annualMintCap(), 0n);
      const topeCobro = await leer(() => token.maxClaim(), 0n);
      const espera = await leer(() => token.claimCooldown(), 0n);
      const halving = await leer(() => token.halvingInterval(), 0n);

      anotar("Nombre", nombre === "Recashea Coin" ? "ok" : "fallo", nombre);
      anotar("Símbolo", simbolo === "RCSHEA" ? "ok" : "fallo", simbolo);
      anotar("Decimales", decimales === 18n ? "ok" : "fallo", String(decimales));
      anotar("Suministro", suministro > 0n ? "ok" : "fallo", `${ethers.formatUnits(suministro, decimales)} ${simbolo}`);
      anotar("Fondo de recompensas", fondo > 0n ? "ok" : "aviso", `${ethers.formatUnits(fondo, decimales)} ${simbolo}`);
      anotar("Dueño", dueno !== ethers.ZeroAddress ? "ok" : "fallo", dueno);
      anotar("Tesorería", tesoreria !== ethers.ZeroAddress ? "ok" : "fallo", tesoreria);
      anotar("Oráculo", oraculo !== ethers.ZeroAddress ? "ok" : "fallo", oraculo);
      anotar("Sin pausa", pausado === false ? "ok" : "aviso", pausado === null ? "no aplica" : pausado ? "pausado" : "activo");
      anotar("Uso cerrado", restringido === true ? "ok" : "aviso", restringido === null ? "no aplica" : restringido ? "transferencias restringidas" : "transferencias abiertas");
      anotar("Tope anual", topeAnual > 0n ? "ok" : "fallo", `${ethers.formatUnits(topeAnual, decimales)} ${simbolo}`);
      anotar("Tope por cobro", topeCobro <= topeAnual ? "ok" : "fallo", `${ethers.formatUnits(topeCobro, decimales)} ${simbolo}`);
      anotar("Espera entre cobros", espera >= 0n ? "ok" : "fallo", `${espera} s`);
      anotar("Halving", halving > 0n ? "ok" : "fallo", `${Number(halving) / 86400} días`);

      const sufijoLocal = artifact.deployedBytecode.slice(-86).toLowerCase();
      const sufijoRemoto = codigo.slice(-86).toLowerCase();
      anotar("Metadata solc", sufijoLocal === sufijoRemoto ? "ok" : "aviso", sufijoLocal === sufijoRemoto ? "coincide con el artifact" : "no coincide");

      $("d-nombre").textContent = nombre;
      $("d-simbolo").textContent = simbolo;
      $("d-suministro").textContent = `${ethers.formatUnits(suministro, decimales)} ${simbolo}`;
      $("d-fondo").textContent = `${ethers.formatUnits(fondo, decimales)} ${simbolo}`;
      $("d-dueno").textContent = dueno;
      $("d-tesoreria").textContent = tesoreria;
      $("d-oraculo").textContent = oraculo;

      if (registro && ethers.isAddress(registro) && registryArtifact) {
        const contratoRegistro = new ethers.Contract(registro, registryArtifact.abi, provider);
        const validado = await leer(() => contratoRegistro.isValidated(direccion), false);
        const aprobaciones = await leer(() => contratoRegistro.approvals(direccion), 0n);
        const quorum = await leer(() => contratoRegistro.requiredAttestations(), 0n);
        anotar("Validación institucional", validado ? "ok" : "aviso", `${aprobaciones}/${quorum} atestaciones`);
        $("d-validacion").textContent = validado ? `Validado ${aprobaciones}/${quorum}` : `Sin quórum ${aprobaciones}/${quorum}`;
      } else {
        anotar("Validación institucional", "aviso", "sin registro indicado");
        $("d-validacion").textContent = "Sin registro";
      }

      pintar(resultados);
      $("link-polygonscan").href = `https://polygonscan.com/token/${direccion}`;
      $("link-verificar").href = `https://polygonscan.com/verifyContract?a=${direccion}`;
      $("link-sourcify").href = `https://repo.sourcify.dev/137/${direccion}`;
    } catch (error) {
      $("lista").appendChild(fila("Error de consulta", "fallo", error.message || String(error)));
      $("resumen").textContent = "Error";
    } finally {
      $("btn-verificar").disabled = false;
    }
  }

  function pintar(resultados) {
    const caja = $("lista");
    caja.innerHTML = "";
    resultados.forEach((r) => caja.appendChild(fila(r.nombre, r.estado, r.detalle)));

    const fallos = resultados.filter((r) => r.estado === "fallo").length;
    const avisos = resultados.filter((r) => r.estado === "aviso").length;
    const ok = resultados.filter((r) => r.estado === "ok").length;

    const chip = $("resumen");
    chip.textContent = `${ok} correctas · ${avisos} avisos · ${fallos} fallos`;
    chip.className =
      "text-label-sm px-gutter-md py-gutter-xs rounded-full " +
      (fallos > 0
        ? "bg-error-container text-on-error-container"
        : avisos > 0
        ? "bg-warning-container text-on-warning-container"
        : "bg-success-container text-on-success-container");

    const chipRed = $("chip-red");
    chipRed.textContent = "Polygon 137";
    chipRed.className = "text-label-sm px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container";
  }

  async function valoresPorDefecto() {
    try {
      const cfg = await cargarConfig();
      if (!$("token").value) $("token").value = cfg.token || "";
      if (!$("registro").value) $("registro").value = cfg.registry || "";
    } catch (_) {}
  }

  async function iniciar() {
    const cfg = await cargarConfig();
    const guardada = localStorage.getItem("rc.coin.token") || "";
    const esAnterior = guardada && cfg.previousToken &&
      guardada.toLowerCase() === cfg.previousToken.toLowerCase();
    $("token").value = esAnterior ? cfg.token || "" : guardada || cfg.token || "";
    $("registro").value = localStorage.getItem("rc.coin.registry") || "";
    $("btn-verificar").addEventListener("click", verificar);

    const despliegue = localStorage.getItem("rc.coin.deployment");
    if (despliegue && !$("token").value) {
      try {
        $("token").value = JSON.parse(despliegue).direccion || "";
      } catch (_) {}
    }

    if (!$("token").value) await valoresPorDefecto();
    if ($("token").value) verificar();
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();

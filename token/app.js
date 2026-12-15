/* Recashea Coin: minar y aplicar RCSHEA solo a deuda y compras en tiendas afiliadas. */
(() => {
  "use strict";

  const PRECIO_USD = 0.01; // 1 RCSHEA = $0.01 aplicado a deuda o compras
  const CLAVES = { contrato: "rc.coin.address", rele: "rc.coin.relay" };

  const estado = { abi: null, contrato: null, signer: null, cuenta: null, proveedor: null };

  const $ = (id) => document.getElementById(id);
  const usd = (rsc) => `$${(rsc * PRECIO_USD).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  function traducir(error) {
    const codigo = error?.code ?? error?.info?.error?.code;
    const texto = error?.shortMessage || error?.message || String(error);
    if (codigo === 4001 || /rejected|denied/i.test(texto)) return "Cancelaste la firma en MetaMask.";
    if (/insufficient funds/i.test(texto)) return "No tienes POL suficiente para el gas.";
    if (/TransfersRestricted/.test(texto)) return "El token está cerrado: solo sirve para deuda y tiendas.";
    if (/ReceiptAlreadyUsed/.test(texto)) return "Ese comprobante ya se usó.";
    if (/ClaimTooSoon/.test(texto)) return "Todavía estás en la espera entre cobros.";
    if (/AnnualCapReached/.test(texto)) return "Se alcanzó el tope anual de emisión.";
    if (/RewardExceedsMaxClaim/.test(texto)) return "La recompensa supera el tope por cobro.";
    return texto;
  }

  function avisar(id, mensaje, tono = "neutro") {
    const el = $(id);
    el.textContent = mensaje;
    el.className =
      "text-body-sm " +
      (tono === "error" ? "text-error" : tono === "ok" ? "text-success" : "text-light-on-surface-variant");
  }

  let config = null;

  async function cargarConfig() {
    if (config) return config;
    try {
      const r = await fetch("config.json", { cache: "no-store" });
      config = r.ok ? await r.json() : {};
    } catch (_) {
      config = {};
    }
    return config;
  }

  async function cargarAbi() {
    if (estado.abi) return estado.abi;
    const ajustes = await cargarConfig();
    const r = await fetch(ajustes.artifact || "artifacts/Token.json", { cache: "no-store" });
    if (!r.ok) throw new Error("No se pudo cargar el ABI del contrato.");
    estado.abi = (await r.json()).abi;
    return estado.abi;
  }

  async function conectar() {
    if (!window.ethereum) {
      avisar("mina-detalle", "Abre esta página dentro de MetaMask para conectar la wallet.", "error");
      return;
    }
    try {
      const cuentas = await window.ethereum.request({ method: "eth_requestAccounts" });
      estado.proveedor = new ethers.BrowserProvider(window.ethereum);
      estado.signer = await estado.proveedor.getSigner();
      estado.cuenta = cuentas[0];
      $("btn-conectar").textContent = `${estado.cuenta.slice(0, 6)}…${estado.cuenta.slice(-4)}`;
      await prepararContrato();
      await refrescar();
    } catch (error) {
      avisar("mina-detalle", traducir(error), "error");
    }
  }

  async function prepararContrato() {
    const ajustes = await cargarConfig();
    const guardada = localStorage.getItem(CLAVES.contrato);
    const esAnterior = guardada && ajustes.previousToken &&
      guardada.toLowerCase() === ajustes.previousToken.toLowerCase();
    const direccion = esAnterior ? ajustes.token : guardada || ajustes.token;
    if (!direccion) {
      $("sin-contrato").classList.remove("hidden");
      return;
    }
    if (!$("input-contrato").value) $("input-contrato").value = direccion;
    $("sin-contrato").classList.add("hidden");
    const abi = await cargarAbi();
    estado.contrato = new ethers.Contract(direccion, abi, estado.signer || estado.proveedor);
  }

  async function refrescar() {
    if (!estado.contrato) return;
    try {
      const [saldo, fondo, espera, halving, restringido] = await Promise.all([
        estado.contrato.balanceOf(estado.cuenta || ethers.ZeroAddress),
        estado.contrato.rewardPool(),
        estado.contrato.claimCooldown(),
        estado.contrato.halvingInterval(),
        estado.contrato.transfersRestricted(),
      ]);
      const rsc = Number(ethers.formatUnits(saldo, 18));
      $("saldo-rsc").textContent = rsc.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      $("saldo-usd").textContent = usd(rsc);
      $("dato-fondo").textContent = `${Number(ethers.formatUnits(fondo, 18)).toLocaleString("en-US")} RCSHEA`;
      $("dato-espera").textContent = `${espera} s`;
      $("dato-halving").textContent = `${Number(halving) / 86400} días`;
      $("dato-transferencias").textContent = restringido ? "No (uso cerrado)" : "Sí";
    } catch (error) {
      avisar("mina-detalle", traducir(error), "error");
    }
  }

  async function minar() {
    if (!estado.contrato) {
      avisar("mina-detalle", "Primero configura la dirección del contrato.", "error");
      return;
    }
    const rele = ($("input-rele").value || "").trim();
    if (!rele) {
      avisar("mina-detalle", "Falta la URL del relé que firma los vales.", "error");
      return;
    }
    localStorage.setItem(CLAVES.rele, rele);
    $("btn-minar").disabled = true;
    try {
      avisar("mina-detalle", "Pidiendo el vale al relé…");
      const respuesta = await fetch(rele.replace(/\/$/, "") + "/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user: estado.cuenta,
          relayUnits: 1,
          storeUnits: 1,
          uptimeUnits: 1,
          callUnits: 1,
          reputationUnits: 1,
        }),
      });
      if (!respuesta.ok) {
        const detalle = await respuesta.text();
        throw new Error(`El relé respondió ${respuesta.status}: ${detalle.slice(0, 140)}`);
      }
      const vale = await respuesta.json();
      avisar("mina-detalle", "Firmando el cobro en MetaMask…");
      const tx = await estado.contrato.claimMiningReward(
        vale.reportHash,
        vale.relayUnits,
        vale.storeUnits,
        vale.uptimeUnits,
        vale.callUnits,
        vale.reputationUnits,
        vale.deadline,
        vale.signature
      );
      await tx.wait();
      avisar("mina-detalle", `Cobrado. Transacción ${tx.hash.slice(0, 10)}…`, "ok");
      await refrescar();
    } catch (error) {
      avisar("mina-detalle", traducir(error), "error");
    } finally {
      $("btn-minar").disabled = false;
    }
  }

  function referido() {
    try {
      return JSON.parse(localStorage.getItem("rc.ref") || "null");
    } catch (_) {
      return null;
    }
  }

  function capturarReferido() {
    const ref = (new URLSearchParams(location.search).get("ref") || "").trim();
    if (/^[A-Za-z0-9._-]{2,24}$/.test(ref)) {
      localStorage.setItem("rc.ref", JSON.stringify({ codigo: ref, fecha: new Date().toISOString() }));
    }
    const guardado = referido();
    if (guardado && guardado.codigo) {
      $("ref-texto").textContent = `Viniste por la invitación de ${guardado.codigo}.`;
      $("ref-aviso").classList.remove("hidden");
      $("ref-aviso").classList.add("flex");
    }
  }

  function reciboDeuda() {
    const guardado = referido();
    if (!guardado || !guardado.codigo) return ethers.hexlify(ethers.randomBytes(32));
    const marca = ethers.hexlify(ethers.randomBytes(2)).slice(2);
    const codigo = guardado.codigo;
    const corto = codigo.length > 20 ? `${codigo.slice(0, 10)}~${codigo.slice(-9)}` : codigo;
    return ethers.encodeBytes32String(`REF:${corto}#${marca}`);
  }

  async function pagarDeuda() {
    if (!estado.contrato) {
      avisar("deuda-detalle", "Primero configura la dirección del contrato.", "error");
      return;
    }
    try {
      const monto = ethers.parseUnits(($("monto-deuda").value || "0").replace(",", "."), 18);
      if (monto <= 0n) throw new Error("Escribe un monto mayor que cero.");
      const recibo = reciboDeuda();
      avisar("deuda-detalle", "Firmando en MetaMask…");
      const tx = await estado.contrato.payDebt(monto, recibo);
      await tx.wait();
      avisar("deuda-detalle", `Aplicado ${$("monto-deuda").value} RCSHEA a tu deuda. Recibo ${recibo.slice(0, 12)}…`, "ok");
      await refrescar();
    } catch (error) {
      avisar("deuda-detalle", traducir(error), "error");
    }
  }

  async function pagarTienda() {
    if (!estado.contrato) {
      avisar("tienda-detalle", "Primero configura la dirección del contrato.", "error");
      return;
    }
    try {
      const tienda = $("sel-tienda").value;
      if (!tienda) throw new Error("Elige una tienda afiliada.");
      const monto = ethers.parseUnits(($("monto-tienda").value || "0").replace(",", "."), 18);
      if (monto <= 0n) throw new Error("Escribe un monto mayor que cero.");
      const pedido = ethers.hexlify(ethers.randomBytes(32));
      avisar("tienda-detalle", "Firmando en MetaMask…");
      const tx = await estado.contrato.payStore(tienda, monto, pedido);
      await tx.wait();
      avisar("tienda-detalle", `Pago aplicado. Pedido ${pedido.slice(0, 12)}…`, "ok");
      await refrescar();
    } catch (error) {
      avisar("tienda-detalle", traducir(error), "error");
    }
  }

  function guardarContrato() {
    const valor = ($("input-contrato").value || "").trim();
    if (!ethers.isAddress(valor)) {
      avisar("mina-detalle", "Esa dirección no es válida.", "error");
      return;
    }
    localStorage.setItem(CLAVES.contrato, valor);
    prepararContrato().then(refrescar);
    avisar("mina-detalle", "Contrato guardado.", "ok");
  }

  function iniciar() {
    const guardado = localStorage.getItem(CLAVES.rele);
    if (guardado) $("input-rele").value = guardado;

    capturarReferido();
    $("btn-conectar").addEventListener("click", conectar);
    $("btn-minar").addEventListener("click", minar);
    $("btn-deuda").addEventListener("click", pagarDeuda);
    $("btn-tienda").addEventListener("click", pagarTienda);
    $("btn-guardar-contrato").addEventListener("click", guardarContrato);

    const despliegue = localStorage.getItem("rc.coin.deployment");
    if (despliegue) {
      try {
        const datos = JSON.parse(despliegue);
        localStorage.setItem(CLAVES.contrato, datos.direccion);
        $("input-contrato").value = datos.direccion;
      } catch (_) {}
    }

    prepararContrato().then(() => {
      if (window.ethereum) {
        window.ethereum
          .request({ method: "eth_accounts" })
          .then((cuentas) => (cuentas.length ? conectar() : null))
          .catch(() => {});
      }
    });
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();

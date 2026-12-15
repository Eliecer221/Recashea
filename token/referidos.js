/* Genera el enlace de invitación. Sin servidor: el código viaja en la URL
   y la app lo guarda en el navegador del invitado. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const VALIDO = /^[A-Za-z0-9._-]{2,24}$/;

  function enlaceBase() {
    return `${location.origin}${location.pathname.replace(/referidos\.html$/, "")}app.html`;
  }

  function generar() {
    const codigo = ($("codigo").value || "").trim();
    if (!VALIDO.test(codigo)) {
      $("aviso-codigo").textContent =
        "El código debe tener entre 2 y 24 caracteres: letras, números, punto, guion o guion bajo.";
      $("aviso-codigo").className = "text-body-sm text-error";
      $("panel-enlace").classList.add("hidden");
      return;
    }

    const url = `${enlaceBase()}?ref=${encodeURIComponent(codigo)}`;
    $("enlace").textContent = url;
    $("panel-enlace").classList.remove("hidden");
    $("aviso-codigo").textContent = `Código válido: ${codigo}`;
    $("aviso-codigo").className = "text-body-sm text-success";

    const texto = "Te invito a Recashea. La app sirve para pagar deuda y comprar en tiendas afiliadas.";
    $("btn-whatsapp").href = `https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`;
    $("btn-telegram").href =
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(texto)}`;
    $("btn-x").href =
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(texto)}&url=${encodeURIComponent(url)}`;
    $("btn-copiar").onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        $("copiado").classList.remove("hidden");
        setTimeout(() => $("copiado").classList.add("hidden"), 2500);
      } catch (_) {
        window.prompt("Copia el enlace:", url);
      }
    };
  }

  function revisarDispositivo() {
    const caja = $("dispositivo");
    let guardado = null;
    try {
      guardado = JSON.parse(localStorage.getItem("rc.ref") || "null");
    } catch (_) {}
    if (guardado && guardado.codigo) {
      caja.textContent = `Este navegador llegó por la invitación de ${guardado.codigo}.`;
    } else {
      caja.textContent = "Este navegador no tiene ninguna invitación guardada.";
    }
  }

  $("btn-generar").addEventListener("click", generar);
  $("codigo").addEventListener("keydown", (e) => {
    if (e.key === "Enter") generar();
  });
  revisarDispositivo();
})();

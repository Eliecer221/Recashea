/* Motor de idiomas de Recashea.
 * Traduce los elementos marcados con data-i18n y guarda la preferencia.
 * Para añadir un idioma basta con agregar su objeto en dict.js.
 */
(() => {
  "use strict";

  const IDIOMAS = [
    { codigo: "es", nombre: "Español", dir: "ltr" },
    { codigo: "en", nombre: "English · US", dir: "ltr" },
    { codigo: "en-gb", nombre: "English · United Kingdom", dir: "ltr", lang: "en-GB" },
    { codigo: "pt", nombre: "Português", dir: "ltr" },
    { codigo: "fr", nombre: "Français", dir: "ltr" },
    { codigo: "it", nombre: "Italiano", dir: "ltr" },
    { codigo: "de", nombre: "Deutsch", dir: "ltr" },
    { codigo: "ru", nombre: "Русский · Rusia", dir: "ltr" },
    { codigo: "ar", nombre: "العربية", dir: "rtl" },
    { codigo: "zh", nombre: "中文", dir: "ltr" },
    { codigo: "hi", nombre: "हिन्दी", dir: "ltr" },
    { codigo: "fa", nombre: "فارسی · Irán", dir: "rtl" },
    { codigo: "ko", nombre: "한국어 · Corea del Sur", dir: "ltr", lang: "ko-KR" },
    { codigo: "ko-kp", nombre: "조선어 · Corea del Norte", dir: "ltr", lang: "ko-KP", alias: "ko" },
    { codigo: "es-cu", nombre: "Español · Cuba", dir: "ltr", lang: "es-CU", alias: "es" },
  ];

  const CLAVE = "rc.lang";

  function diccionario() {
    return window.RC_I18N || {};
  }

  const ALIAS = { "ko-kp": "ko", "es-cu": "es" };

  function traducir(clave, idioma) {
    const d = diccionario();
    const base = d[idioma] ? idioma : ALIAS[idioma] || idioma;
    return (d[base] && d[base][clave]) || (d.es && d.es[clave]) || null;
  }

  function aplicar(idioma) {
    const meta = IDIOMAS.find((i) => i.codigo === idioma) || IDIOMAS[0];
    document.documentElement.lang = meta.lang || meta.codigo;
    document.documentElement.dir = meta.dir;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const texto = traducir(el.dataset.i18n, meta.codigo);
      if (texto) el.textContent = texto;
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const texto = traducir(el.dataset.i18nAria, meta.codigo);
      if (texto) el.setAttribute("aria-label", texto);
    });

    document.querySelectorAll("[data-lang-actual]").forEach((el) => {
      el.textContent = meta.nombre;
    });

    const selector = document.getElementById("rc-lang-select");
    if (selector) selector.value = meta.codigo;

    try {
      localStorage.setItem(CLAVE, meta.codigo);
    } catch (_) {}
  }

  function idiomaInicial() {
    const enlace = new URLSearchParams(location.search).get("lang");
    if (enlace && IDIOMAS.some((i) => i.codigo === enlace)) return enlace;
    let guardado = null;
    try {
      guardado = localStorage.getItem(CLAVE);
    } catch (_) {}
    if (guardado && IDIOMAS.some((i) => i.codigo === guardado)) return guardado;
    const navegador = (navigator.language || "es").toLowerCase();
    if (navegador === "en-gb" || navegador === "en-uk") return "en-gb";
    if (navegador.startsWith("ko")) return "ko";
    if (navegador.startsWith("fa")) return "fa";
    if (navegador === "es-cu") return "es-cu";
    const base = navegador.slice(0, 2);
    return IDIOMAS.some((i) => i.codigo === base) ? base : "es";
  }

  function crearSelector() {
    if (document.getElementById("rc-lang")) return;

    const caja = document.createElement("div");
    caja.id = "rc-lang";
    caja.style.cssText =
      "position:fixed;left:12px;bottom:96px;z-index:60;display:flex;align-items:center;gap:6px;" +
      "background:#fff;border:1px solid #D7E3E8;border-radius:999px;padding:6px 10px;" +
      "box-shadow:0 6px 18px rgba(14,116,144,.12);font:500 12px/1 'Instrument Sans',system-ui,sans-serif;color:#0E7490";

    const icono = document.createElement("span");
    icono.className = "material-symbols-outlined";
    icono.setAttribute("aria-hidden", "true");
    icono.style.fontSize = "16px";
    icono.textContent = "language";

    const selector = document.createElement("select");
    selector.id = "rc-lang-select";
    selector.setAttribute("aria-label", "Idioma");
    selector.style.cssText =
      "border:0;background:transparent;color:#0E7490;font:inherit;outline:none;cursor:pointer";
    IDIOMAS.forEach((i) => {
      const opcion = document.createElement("option");
      opcion.value = i.codigo;
      opcion.textContent = i.nombre;
      selector.appendChild(opcion);
    });
    selector.addEventListener("change", () => aplicar(selector.value));

    caja.appendChild(icono);
    caja.appendChild(selector);
    document.body.appendChild(caja);
  }

  function iniciar() {
    crearSelector();
    aplicar(idiomaInicial());
  }

  window.RC_I18N_API = { aplicar, idiomas: IDIOMAS };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();

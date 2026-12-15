---
name: "Recashea — Design System"
description: "Sistema de diseño móvil de alta claridad y alto contraste para préstamos en efectivo y compras en cuotas sin interés, con identidad en cian oscuro y azul."
---

## Overview

Recashea combina la frescura y confianza de un cian oscuro profundo con la fuerza de un azul vibrante y tipografía geométrica limpia sobre superficies blancas y neutras. El diseño está pensado para que cualquier persona entienda de un vistazo cuánto efectivo tiene disponible, cuántas cuotas faltan por pagar y cuál es su próximo vencimiento, sin jerga bancaria ni fricción visual.

- **Estilo:** Fintech moderno de alto contraste, limpio y directo.
- **Público:** Usuarios móviles en Latinoamérica que buscan liquidez rápida en efectivo o financiamiento en cuotas claras.
- **Respuesta emocional:** Confianza inmediata, transparencia total en montos y fechas, y sensación de progreso al subir de nivel.

## Colors

La paleta parte del cian oscuro (`brand-cyan: "#0E7490"`) para la tarjeta principal de línea disponible y tarjetas de nivel, combinado con un azul vibrante (`brand-blue: "#1D4ED8"`) para los botones de acción principal y estados activos. Las tarjetas de datos viven sobre blanco puro (`surface-container-lowest: "#FFFFFF"`) encima de un lienzo gris azulado muy suave (`surface: "#F4F8FA"`).

```yaml
colors:
  brand-cyan: "#0E7490"
  on-brand-cyan: "#FFFFFF"
  brand-blue: "#1D4ED8"
  on-brand-blue: "#FFFFFF"
  success: "#137A3E"
  on-success: "#FFFFFF"
  success-container: "#DCF5E5"
  on-success-container: "#0B4F27"
  warning: "#9A5B00"
  on-warning: "#FFFFFF"
  warning-container: "#FFF0D1"
  on-warning-container: "#6B3E00"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#93000A"
  light:
    primary: "#1D4ED8"
    on-primary: "#FFFFFF"
    primary-container: "#0E7490"
    on-primary-container: "#FFFFFF"
    secondary: "#334155"
    on-secondary: "#FFFFFF"
    secondary-container: "#E2E8F0"
    on-secondary-container: "#0F172A"
    surface: "#F4F8FA"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#EAF1F5"
    surface-container: "#E0EBF0"
    surface-container-high: "#D5E2EA"
    on-surface: "#0F172A"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#DCE6EC"
    inverse-surface: "#1E293B"
    inverse-on-surface: "#F4F8FA"
  dark:
    primary: "#38BDF8"
    on-primary: "#082F49"
    primary-container: "#0E7490"
    on-primary-container: "#E0F2FE"
    secondary: "#94A3B8"
    on-secondary: "#0F172A"
    secondary-container: "#1E293B"
    on-secondary-container: "#F1F5F9"
    surface: "#0B1319"
    surface-container-lowest: "#111C24"
    surface-container-low: "#16242E"
    surface-container: "#1C2D39"
    surface-container-high: "#233644"
    on-surface: "#F1F5F9"
    on-surface-variant: "#94A3B8"
    outline: "#64748B"
    outline-variant: "#263845"
    inverse-surface: "#F1F5F9"
    inverse-on-surface: "#0F172A"
```

## Typography

**Lexend** aporta presencia geométrica y legibilidad numérica en los montos de crédito y encabezados. **Instrument Sans** sostiene las etiquetas, listas de cuotas y descripciones operativas. **Spline Sans Mono** se reserva para códigos de referencia, números de operación y montos tabulares de comprobantes. Todos los montos financieros deben usar `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Lexend"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Lexend"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Lexend"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Lexend"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Lexend"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

El sistema está optimizado para pantallas móviles (`390px`) con márgenes laterales constantes de `16px` (`page-margin`) y una grilla base de `4px` / `8px`. Las secciones principales se separan con `20px` o `24px`, mientras que los elementos internos de una tarjeta usan `12px` o `16px` de relleno y separación.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 28px
  page-margin: 16px
```

## Elevation & Depth

Se priorizan **capas tonales y bordes sutiles** sobre sombras pesadas. Las tarjetas blancas (`surface-container-lowest`) destacan naturalmente sobre el fondo gris suave (`surface`) con un borde fino de `1px` (`outline-variant`) cuando es necesario delimitar filas o resúmenes. La tarjeta hero amarilla (`brand-yellow`) no necesita sombra para dominar la jerarquía visual.

## Shapes

Bordes generosos y amigables propios de fintech moderna: botones tipo píldora (`full`), tarjetas principales con esquinas amplias (`lg: 20px` o `xl: 28px`), y chips o insignias compactas (`md: 16px` / `full`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Las transiciones son rápidas y precisas (`120ms` para cambios de estado en botones y pestañas; `220ms` para apertura de hojas o modales). Solo se animan `transform`, `opacity` y color, respetando `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tono:** Cercano, claro y directo en español latinoamericano ("Tu efectivo disponible", "Paga a tiempo y sube de nivel").
- **Mayúsculas:** Tipo oración (Sentence case) en títulos, botones y etiquetas.
- **Acciones:** Verbos claros con el resultado ("Solicitar efectivo", "Pagar cuota", "Simular préstamo").
- **Montos y fechas:** Montos en dólares (`$180.00`) o moneda local con `tabular-nums`, fechas cortas legibles (`14 dic`, `En 5 días`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

Patrones propios de Recashea, sin archivo de sticker sheet porque se componen con los
anteriores:

- **Tarjeta principal en cian:** `section` con `bg-brand-cyan text-on-brand-cyan rounded-xl`,
  cifra en `font-display`, chip translúcido y botón blanco a ancho completo.
- **Fila con icono:** cápsula de 36 px con `material-symbols-outlined`, título, detalle en
  `body-sm` y monto en `tabular-nums` alineado a la derecha.
- **Chip de estado:** `bg-success-container`, `bg-warning-container` o `bg-error-container` con
  texto `label-sm`, siempre con icono cuando el estado es crítico.
- **Selector de método de pago:** tarjeta con borde `brand-cyan` y fondo
  `surface-container` cuando está elegida; borde neutro cuando no.
- **Interruptor de autorización:** pista de 44 × 24 px que pasa de
  `surface-container-high` a `brand-cyan` al activarse.

## Arquitectura del prototipo

El prototipo no tiene build. Los tokens viven en un solo lugar y las dieciocho pantallas los
consumen desde ahí, de modo que un cambio de color, radio o tipografía se hace una vez.

```
recashea/
├── index.html                    Índice: navegación, vista previa y documentos
├── assets/design/
│   ├── tailwind.config.js        Fuente única de tokens (color, radio, espacio, tipo, movimiento)
│   └── tokens.css                Variables CSS espejo + marco de teléfono + foco y movimiento
├── images/recashea_logo.png      Logotipo local (sin depender de URLs externas)
├── pantallas/<seccion>/<Pantalla>.html
└── docs/                         Sistema de diseño y documentos legales
```

### Capas

1. **Tokens.** `assets/design/tailwind.config.js` expone la paleta, la escala de radios
   (8/12/16/20/28 px), los espacios de gutter, las familias tipográficas y las curvas de
   movimiento. `tokens.css` repite esos valores como variables CSS (`--rc-cyan`,
   `--rc-radius-lg`, `--rc-duration-enter`…) para lo que no pasa por Tailwind.
2. **Pantallas.** Cada archivo carga Tailwind CDN, el config compartido y las tipografías
   Lexend, Instrument Sans y Spline Sans Mono. No hay estilos de color propios: todo sale de
   las clases del sistema (`bg-brand-cyan`, `text-light-on-surface-variant`, `rounded-xl`).
3. **Índice.** Usa el mismo config y las mismas clases que las pantallas, más el marco de
   teléfono de `tokens.css` para la vista previa. Así el índice no se siente como otro
   producto.
4. **Entrega.** Sitio estático puro: Render sirve la raíz del repositorio y GitHub Pages
   actúa de respaldo. Cada push a `main` republica.

### Cómo añadir una pantalla

1. Crea `pantallas/<seccion>/<Nombre>.html` copiando el encabezado de otra pantalla: Tailwind
   CDN, `../../assets/design/tailwind.config.js`, tipografías y `tokens.css` si necesitas el
   foco o el movimiento.
2. Construye con las clases del sistema; no escribas hex sueltos.
3. Enlaza la pantalla desde el índice añadiendo su entrada en la sección correspondiente.
4. Añade el enlace de vuelta al índice con el botón `rc-volver` que ya usan las demás.

### Reglas de consistencia

- Un solo cian (`#0E7490`) y un solo azul (`#1D4ED8`); el resto son estados.
- Radios de 20 px en tarjetas y de 999 px en botones y chips.
- Cifras siempre tabulares (`tabular-nums`) y referencias en monoespaciada.
- Transiciones de 120 ms para estados y 220 ms para superficies; nada más largo.
- Ningún texto de relleno: cada pantalla responde a una pregunta del usuario.

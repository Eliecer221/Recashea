# Recashea — prototipo de producto

Interfaz navegable de Recashea, el servicio de efectivo inmediato y compras en cuotas sin
interés: préstamos en dólares, plan de pagos, garantías, firma electrónica, comercios
aliados, socios de franquicia y paneles de administración.

Este repositorio reúne las dieciocho pantallas del producto en una sola estructura, un índice
para recorrerlas y los documentos de diseño, económicos y legales que las acompañan. Todo
funciona con datos de ejemplo: no hay backend, no se procesan pagos y no se valida identidad.

## Cómo verlo

```bash
cd recashea
python3 -m http.server 12000
```

Abre <http://localhost:12000>. El índice enlaza cada pantalla y permite verla dentro de un
marco de teléfono. También puedes abrir cualquier archivo de `pantallas/` directamente.

Las pantallas cargan Tailwind, Material Symbols y las tipografías Lexend, Instrument Sans y
Spline Sans Mono desde CDN, así que necesitan conexión a internet.

## Pantallas

| Sección | Pantalla | Ruta | Qué muestra |
| --- | --- | --- | --- |
| Usuario | Inicio | `pantallas/inicio-efectivo/InicioEfectivo.html` | Efectivo disponible, nivel, próximo vencimiento y movimientos |
| Usuario | Registro | `pantallas/registro-verificacion/RegistroVerificacion.html` | Alta con KYC: documento, selfie y aceptación del contrato |
| Usuario | Solicitar efectivo | `pantallas/solicitar-efectivo/SolicitarEfectivo.html` | Simulador de monto y plazo con costo total |
| Usuario | Garantías | `pantallas/garantias-afiliacion/GarantiasAfiliacion.html` | Domiciliación de nómina, vehículo o inmueble |
| Usuario | Contrato | `pantallas/contrato-firma/ContratoFirma.html` | Pagaré digital, sello biométrico y evidencia |
| Usuario | Cuotas | `pantallas/pagos-cuotas/PagosCuotas.html` | Plan de pagos, comprobante y reporte |
| Usuario | Refinanciar | `pantallas/refinanciar-deuda/RefinanciarDeuda.html` | Reestructuración del saldo con nuevo calendario |
| Usuario | Perfil | `pantallas/perfil-nivel/PerfilNivel.html` | Datos, nivel de confianza y cuentas bancarias |
| Usuario | Métodos de pago | `pantallas/metodos-pago/MetodosPago.html` | Cuenta bancaria, Pago Móvil, débito y crédito, con autorización al escanear |
| Usuario | Pagar con QR | `pantallas/pago-qr/PagoQR.html` | Escaneo del QR del comercio, plan de cuotas, método autorizado y comprobante |
| Comercios | Panel de tienda | `pantallas/comercios-app/ComerciosApp.html` | Ventas financiadas, comisiones y saldo por liquidar |
| Comercios | Alta de tienda | `pantallas/comercios-registro/ComerciosRegistro.html` | Registro del aliado con RIF y cuenta de abono |
| Comercios | Cuenta de cobro | `pantallas/comercios-cobros/CuentasCobro.html` | Cuenta bancaria verificada que recibe los pagos autorizados |
| Comercios | Liquidaciones | `pantallas/comercios-liquidaciones/ComerciosLiquidaciones.html` | Historial de pagos desde la cuenta madre |
| Socios | Franquicia | `pantallas/socios-franquicia/SociosFranquicia.html` | Socios promotores por invitación y 30 % neto |
| Admin | Panel maestro | `pantallas/admin-panel/AdminPanel.html` | Cartera, mora, aprobaciones y sellos biométricos |
| Admin | Panel móvil | `pantallas/admin-movil/AdminMovil.html` | Versión compacta del panel maestro |
| Admin | Distribución de ganancias | `pantallas/admin-ganancias/DistribucionGanancias.html` | Calculadora de ingresos, costos y reparto 70 / 30 |

## Estructura

```
index.html                 Índice con vista previa en marco de teléfono
assets/design/             Tokens compartidos: tailwind.config.js y tokens.css
images/recashea_logo.png   Logotipo local
pantallas/<seccion>/       Una carpeta por pantalla, con navegación entre ellas
docs/                      Sistema de diseño y documentos legales
```

Los tokens de color, radio, espacio, tipografía y movimiento viven en
`assets/design/tailwind.config.js`; las dieciocho pantallas y el índice lo cargan desde ahí, así
que un cambio de diseño se hace una sola vez.

Las pantallas se enlazan entre sí con rutas relativas (`../pagos-cuotas/PagosCuotas.html`), de modo
que el recorrido del usuario funciona sin servidor especial: cualquier servidor de archivos
estáticos sirve.

## Sistema de diseño

Resumen de `docs/recashea_design_system.md`:

- **Color:** cian oscuro `#0E7490` para la tarjeta de crédito y los niveles, azul `#1D4ED8`
  para acciones principales, lienzo `#F4F8FA` y superficies blancas.
- **Tipografía:** Lexend para títulos y montos, Instrument Sans para texto y etiquetas,
  Spline Sans Mono para referencias y cifras tabulares.
- **Forma:** botones tipo píldora, tarjetas de 20–28 px de radio, bordes finos en lugar de
  sombras pesadas.
- **Movimiento:** 120 ms para cambios de estado y 220 ms para hojas y modales, respetando
  `prefers-reduced-motion`.
- **Voz:** español latinoamericano, frases cortas, verbos con resultado ("Solicitar
  efectivo", "Pagar cuota").

## Flujo de pago en tienda

1. El usuario registra su cuenta bancaria, Pago Móvil, tarjeta de débito, tarjeta de crédito,
   PayPal, Zelle, MetaMask (USDT) y Binance Pay en `MetodosPago.html`, y activa la autorización
   de débito al escanear.
2. Escanea el QR del comercio en `PagoQR.html`: la app muestra tienda, RIF, monto, inicial y
   cuotas cada 14 días.
3. Elige el método autorizado y confirma con huella o código de un solo uso. La autorización
   queda con folio (`RC-AUT-…`) y la tienda ve el neto tras la comisión.
4. El comercio registra su cuenta receptora y sus cobros internacionales en `CuentasCobro.html`
   y recibe el abono diario o semanal.

## Cómo gana Recashea

Resumen de `docs/modelo_de_negocio_y_distribucion_de_ganancias_recashea.md`, con referencia en
las tarifas públicas de Cashea (consulta diciembre de 2026):

| Quién paga | Concepto | Tarifa |
| --- | --- | --- |
| Comercio | Activación | $0 |
| Comercio | Servicio tecnológico | 2,5 % |
| Comercio | Tarifa por adelanto | 3 % |
| Comercio | Comisión total | 5,5 % (sitios online: 3,5 %) |
| Comercio | Liquidación | Diaria opcional |
| Usuario | Interés | 0 % |
| Usuario | Cuotas | Hasta 12, cada 14 días |
| Usuario | Cuota atrasada | $2 por cuota, 5 días de gracia + 1 % mensual de mora |
| Socio | Participación | 35 % de la utilidad neta + 5 % por sitio online |

El 100 % del ingreso entra a la Cuenta Madre administrada; de ahí salen los costos y solo
después se reparte la utilidad neta: **65 % administración y 35 % socio promotor**. La pantalla
`DistribucionGanancias.html` recalcula ingresos, costos, utilidad y reparto al cambiar cualquier
supuesto, e incluye la comparación con Cashea y el costo de cada riel de pago.

## Documentos legales

| Documento | Contenido |
| --- | --- |
| `docs/contrato_marco_tripartito_recashea.md` | Financiamiento electrónico, pagaré digital, KYC, garantías, mora, cuenta madre y anexos |
| `docs/contrato_de_franquicia_y_socios_promotores_30_neto_recashea.md` | Licencia de marca, socios promotores por invitación y 30 % de la ganancia neta |
| `docs/paquete_legal_de_constituci_n_y_registro_recashea_c.a..md` | Constitución en SAREN, estatutos, registro de marca en SAPI y checklist de entes |
| `docs/modelo_de_negocio_y_distribucion_de_ganancias_recashea.md` | Tarifas, estructura de costos, reparto 70 / 30 y ejemplo numérico |

Los textos son borradores de trabajo. Antes de usarlos con clientes reales necesitan
revisión de un abogado venezolano y validación ante el SENIAT, la SUNDDE y el SAREN.

## Estado y siguientes pasos

Lo que hay: interfaz completa y coherente, navegación entre pantallas, simuladores, flujo de
pago con QR y calculadora de reparto, todo con datos de ejemplo.

Lo que falta para convertirlo en producto:

1. **Backend**: cuentas, KYC, originación del préstamo, plan de cuotas, mora y liquidaciones.
2. **Motor de cálculo**: tasas, comisiones, refinanciación y distribución entre plataforma,
   comercio y socio.
3. **Firma electrónica**: generación del pagaré, sello de evidencia y almacenamiento.
4. **Pagos**: conciliación bancaria, débito por nómina y liquidación a comercios.
5. **Administración real**: aprobaciones con roles, auditoría y reportes fiscales.

## Aviso

Prototipo de interfaz con datos ficticios. Los montos, nombres, cédulas, RIF y referencias
son ejemplos. No constituye oferta de crédito ni asesoría legal o financiera.

"""Genera los documentos legales por país de Recashea (HTML estático)."""
import html
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from legal_data import PAISES  # noqa: E402

DESTINO = Path(__file__).resolve().parent.parent / "legal"
VIGENCIA = "borrador de diciembre de 2026"

ESTADOS = {
    "operativo": ("Operativo", "bg-success-container text-on-success-container"),
    "restringido": ("Operativo con restricciones", "bg-warning-container text-on-warning-container"),
    "no disponible": ("No disponible", "bg-error-container text-on-error-container"),
}

CONFIANZA = {
    "alta": ("Base normativa verificada", "bg-success-container text-on-success-container"),
    "media": ("Requiere confirmación local", "bg-warning-container text-on-warning-container"),
    "baja": ("Requiere estudio local previo", "bg-error-container text-on-error-container"),
}


def e(texto):
    return html.escape(str(texto), quote=True)


def cabeza(titulo, descripcion):
    return f"""<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{e(titulo)}</title>
    <meta name="description" content="{e(descripcion)}" />
    <meta name="theme-color" content="#0E7490" />
    <link rel="icon" href="../images/recashea_logo.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Lexend:wght@500;600;700&family=Spline+Sans+Mono:wght@500&display=swap" rel="stylesheet" />
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500&family=Noto+Sans+Arabic:wght@400;500&family=Noto+Sans+SC:wght@400;500&family=Noto+Sans+Devanagari:wght@400;500&display=swap" rel="stylesheet" />
    <style>
      body {{ font-family: 'Instrument Sans', 'Noto Sans KR', 'Noto Sans SC', 'Noto Sans Arabic', 'Noto Sans Devanagari', system-ui, sans-serif; }}
    </style>
    <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block" rel="stylesheet" />
    <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
    <script src="../assets/design/tailwind.config.js"></script>
    <link rel="stylesheet" href="../assets/design/tokens.css" />
  </head>"""


def clausulas(items, inicio=1):
    filas = []
    for i, texto in enumerate(items, start=inicio):
        filas.append(
            f"""          <li class="flex gap-gutter-md">
            <span class="shrink-0 w-7 h-7 rounded-full bg-light-surface-container text-brand-blue font-label text-label-sm grid place-items-center tabular-nums">{i}</span>
            <p class="text-body-md text-light-on-surface-variant">{texto}</p>
          </li>"""
        )
    return "\n".join(filas)


def bloque_documento(doc_id, titulo, base, items):
    return f"""      <section id="{doc_id}" class="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md scroll-mt-24">
        <div class="flex flex-col gap-gutter-xs">
          <h2 class="font-headline text-headline-md text-light-on-surface">{e(titulo)}</h2>
          <p class="font-mono text-mono-sm text-brand-blue">{base}</p>
        </div>
        <ol class="flex flex-col gap-gutter-md">
{clausulas(items)}
        </ol>
      </section>"""


def documentos(p):
    n = p["nombre"]
    moneda = p["moneda"]
    tope = p["tope"]
    consumo = p["ley_consumo"]
    datos = p["ley_datos"]
    firma = p["ley_firma"]
    cobro = p["ley_cobro"]
    aml = p["aml"]
    autoridad = p["consumo_autoridad"]
    datos_autoridad = p["datos_autoridad"]
    regulador = p["regulador"]
    reclamos = p["reclamos"]

    terminos = [
        f"<strong>Prestador del servicio.</strong> Recashea presta la plataforma de financiamiento y pagos descrita en la aplicación. En {n} actúa bajo supervisión de {regulador} cuando la actividad lo exige, y cumple la normativa de consumo de {consumo}.",
        f"<strong>Aceptación electrónica.</strong> El uso de la app implica aceptar estos términos. La aceptación se registra con sello de tiempo, dirección IP, identificador del dispositivo y hash del documento, con la validez que reconoce {firma}.",
        f"<strong>Capacidad y registro.</strong> Solo pueden contratar personas mayores de edad con capacidad legal, que completen la verificación de identidad (KYC), domicilio y titularidad de la cuenta de pago.",
        f"<strong>Qué hace la plataforma.</strong> Ofrece efectivo en cuotas, financiamiento de compras en comercios afiliados, cobro con QR y seguimiento de la deuda. No es un banco y no capta depósitos del público.",
        f"<strong>Precio y transparencia.</strong> Antes de cada operación se muestra el monto desembolsado, el costo total, el número de cuotas y la fecha de cada vencimiento. Los cargos respetan {tope}.",
        f"<strong>Obligaciones del usuario.</strong> Dar información veraz, mantener actualizados sus datos, pagar en fecha, no ceder ni compartir su cuenta y reportar de inmediato el uso no autorizado.",
        f"<strong>Conductas prohibidas.</strong> Suplantar identidad, usar documentos ajenos, abrir cuentas múltiples para eludir límites, lavar activos o financiar actividades ilícitas. El incumplimiento suspende la cuenta y se reporta a {aml}.",
        f"<strong>Suspensión y terminación.</strong> Recashea puede suspender el servicio por riesgo, orden de autoridad o incumplimiento, sin perjuicio de exigir el saldo pendiente por las vías legales.",
        f"<strong>Propiedad intelectual.</strong> La marca, el software y el diseño son de Recashea. El usuario recibe una licencia de uso personal, limitada y no transferible.",
        f"<strong>Límites de responsabilidad.</strong> Recashea responde por el servicio que presta, no por la calidad de los bienes o servicios de los comercios afiliados. Las fallas técnicas, el mantenimiento y la fuerza mayor se atienden con planes de continuidad.",
        f"<strong>Reclamos.</strong> El usuario puede reclamar por {reclamos}. La respuesta se da en el plazo legal aplicable y, si no hay acuerdo, puede acudir a {autoridad}.",
        f"<strong>Ley aplicable y jurisdicción.</strong> Rige la ley de {n}. Las partes buscan primero una solución directa y luego acuden a los tribunales competentes del domicilio del usuario cuando la norma de consumo lo imponga.",
        "<strong>Modificaciones y nulidad parcial.</strong> Los cambios sustanciales se comunican con antelación razonable y se registran en la app. Si una cláusula se declara nula, el resto mantiene su vigencia.",
    ]

    credito = [
        f"<strong>Partes.</strong> Recashea, como financiadora, y el usuario, como deudor, identificado con los datos verificados en el KYC. En {n} el contrato se rige por {consumo} y por el Código Civil y Comercial aplicable.",
        "<strong>Objeto.</strong> Se otorga una línea de financiamiento electrónico en dos modalidades: entrega de efectivo y pago del precio de bienes o servicios adquiridos en comercios afiliados, con subrogación de Recashea frente al comercio.",
        f"<strong>Condiciones económicas.</strong> Capital, interés, comisiones y cargos se detallan en el plan de pagos. El costo total no puede exceder {tope}.",
        "<strong>Plan de pagos.</strong> Cada operación genera un calendario con fecha, monto y saldo. El usuario recibe el calendario por la app y puede consultarlo en todo momento.",
        "<strong>Pago anticipado.</strong> El usuario puede pagar total o parcialmente antes del vencimiento, sin penalidad y con reducción proporcional de intereses no devengados.",
        f"<strong>Mora.</strong> El retraso genera intereses moratorios dentro del límite legal de {n} y suspende la línea. Antes de demandar, Recashea ofrece refinanciación.",
        "<strong>Vencimiento anticipado.</strong> Si la mora supera el plazo pactado sin acuerdo de pago, se declara exigible el saldo total. El cobro se hace por las vías legales y nunca por decomiso privado.",
        f"<strong>Garantías.</strong> Cuando se ofrezca un bien en garantía, la prenda o hipoteca se formaliza e inscribe conforme a la ley de {n}. La carga de documentos en la app no perfecciona el gravamen.",
        "<strong>Evidencia electrónica.</strong> La firma electrónica, el sello biométrico cuando se use, el hash del contrato y el registro de pagos constituyen prueba de la obligación y de su estado.",
        "<strong>Datos personales.</strong> El tratamiento se rige por esta misma aceptación y por la política de privacidad, conforme a " + datos + ".",
        f"<strong>Cobro y respeto al deudor.</strong> El cobro se ajusta a {cobro}. No se contacta a terceros, no se publica la deuda y no se ejerce presión indebida.",
        f"<strong>Ley aplicable.</strong> Rige la ley de {n}. El usuario conserva las acciones de consumo ante {autoridad}.",
    ]

    privacidad = [
        f"<strong>Responsable.</strong> Recashea trata los datos personales de sus usuarios y comercios. El canal de privacidad está publicado en la app y responde en los plazos de {datos}.",
        "<strong>Datos que se tratan.</strong> Identificación, contacto, documento, domicilio, datos financieros y de ingresos, historial de pagos, datos del dispositivo y, cuando corresponde, datos biométricos para verificar identidad.",
        "<strong>Datos sensibles.</strong> La biometría se usa solo para verificar identidad y prevenir fraude, con consentimiento explícito y alternativa de verificación cuando la norma lo exige.",
        "<strong>Base jurídica.</strong> Consentimiento, ejecución del contrato, cumplimiento de obligaciones legales y, cuando aplica, interés legítimo ponderado con los derechos del titular.",
        "<strong>Finalidades.</strong> Evaluar crédito, ejecutar pagos, cobrar, prevenir fraude y lavado, atender reclamos, cumplir requerimientos de autoridad y mejorar el servicio con datos agregados.",
        f"<strong>Encargados y transferencias.</strong> Se comparten datos con proveedores de identidad, pasarelas de pago, centrales de riesgo y autoridades cuando la ley lo exige. Las transferencias internacionales se documentan conforme a {datos}.",
        "<strong>Conservación.</strong> Los datos se conservan mientras dure la relación y luego por los plazos legales de defensa, contables y fiscales. Después se eliminan o se anonimizan.",
        f"<strong>Derechos del titular.</strong> Acceso, rectificación, actualización, supresión, oposición, portabilidad y revocación del consentimiento, ejercibles desde la app o por escrito. La autoridad es {datos_autoridad}.",
        "<strong>Seguridad.</strong> Cifrado en tránsito y en reposo, control de accesos, registro de auditoría y pruebas de seguridad periódicas. Los incidentes se notifican a la autoridad y a los afectados cuando corresponde.",
        "<strong>Cookies y menores.</strong> La app usa cookies técnicas y de medición con aviso previo. No se celebra contrato con menores de edad y no se tratan sus datos con fines comerciales.",
    ]

    pagos = [
        f"<strong>Medios admitidos.</strong> Transferencia bancaria local, pago móvil cuando exista en {n}, tarjetas de débito y crédito, y rieles internacionales habilitados. Cada medio informa su costo antes de confirmar.",
        f"<strong>Moneda.</strong> La moneda de cuenta es {moneda}. Cuando el pago se haga en otra moneda, se aplica el tipo de cambio informado en la app al momento de la operación.",
        "<strong>Acreditación.</strong> El pago se considera recibido cuando la entidad liquidadora lo confirma. Los tiempos de acreditación se informan por medio de pago y no dependen solo de Recashea.",
        "<strong>Comisión al comercio.</strong> La comisión se pacta en el contrato de afiliación, se descuenta en la liquidación y se detalla en el estado de cuenta semanal del comercio.",
        "<strong>Liquidación.</strong> El comercio recibe el abono en su cuenta verificada según el calendario pactado. Las devoluciones y contracargos se compensan en la siguiente liquidación.",
        f"<strong>Cobro extrajudicial.</strong> Recordatorios por la app, correo y teléfono en horarios razonables, conforme a {cobro}. Sin llamadas a terceros ni mensajes que expongan la deuda.",
        "<strong>Domiciliación.</strong> El usuario puede autorizar débitos automáticos y revocarlos cuando quiera. La revocación no extingue la deuda, solo cambia el medio de pago.",
        "<strong>Contracargos y disputas.</strong> El usuario puede desconocer un cargo desde la app. Recashea investiga con la pasarela y responde en el plazo de la red de tarjetas o del banco.",
        f"<strong>Prevención de fraude y lavado.</strong> Se aplican controles de conocimiento del cliente y reporte de operaciones a {aml}. Las operaciones sospechosas pueden bloquearse sin aviso previo al usuario.",
    ]

    riesgo = [
        "<strong>Naturaleza del producto.</strong> Es un financiamiento con costo. No es una inversión, no genera rendimiento y no convierte al usuario en socio de Recashea.",
        "<strong>Sobrendeudamiento.</strong> Tomar varias obligaciones a la vez puede superar la capacidad de pago. La app muestra la relación entre cuota e ingreso antes de aprobar.",
        f"<strong>Costo total.</strong> El usuario debe leer el costo total y la tasa antes de firmar. El límite aplicable en {n} es {tope}.",
        "<strong>Consecuencias de la mora.</strong> Intereses moratorios, suspensión de la línea, reporte a centrales de riesgo cuando la ley lo permite y, en último caso, cobro judicial.",
        "<strong>Garantías.</strong> Si se otorga un bien en garantía y no se paga, el bien puede ejecutarse conforme a la ley. Nunca se toma un bien sin proceso legal.",
        "<strong>Recashea Coin.</strong> El token RCSHEA es de uso cerrado: no se vende, no se cambia por dinero y solo sirve para pagar deuda o comprar en tiendas afiliadas. No tiene precio de mercado garantizado.",
        "<strong>Datos y evidencia.</strong> La firma electrónica y los registros de la app se usarán como prueba. El usuario puede solicitar copia de todo lo firmado.",
        "<strong>Declaración.</strong> El usuario declara haber leído este aviso, entender el costo y aceptar el plan de pagos sin presión de terceros.",
    ]

    afiliacion = [
        f"<strong>Partes y objeto.</strong> Recashea y el comercio, franquiciado o socio promotor acuerdan integrarse a la red para vender con financiamiento en cuotas y cobro con QR, conforme a {consumo}.",
        "<strong>Alta y verificación.</strong> El comercio acredita existencia legal, RIF o equivalente fiscal, titularidad de la cuenta de abono y representación. Recashea puede rechazar o suspender el alta por riesgo.",
        "<strong>Obligaciones del comercio.</strong> Entregar el bien o servicio, emitir factura válida, respetar garantías y devoluciones, y no recargar el precio por pagar en cuotas.",
        "<strong>Comisión y liquidación.</strong> La comisión se informa en el anexo comercial y se descuenta en la liquidación. El comercio recibe el detalle de cada operación y su estado.",
        "<strong>Contracargos y fraude.</strong> El comercio responde por ventas simuladas, entrega no realizada o documentación falsa. Recashea puede compensar el monto en la siguiente liquidación.",
        "<strong>Prohibiciones.</strong> Sobreprecio por financiamiento, venta de bienes restringidos, suplantación de identidad del usuario y uso de la marca sin autorización.",
        "<strong>Marca y publicidad.</strong> El comercio usa la marca solo en los términos del anexo y no puede prometer aprobación de crédito ni condiciones que Recashea no haya publicado.",
        "<strong>Datos.</strong> El comercio trata los datos del usuario solo para ejecutar la venta, con las obligaciones de " + datos + ".",
        f"<strong>Terminación.</strong> Cualquiera de las partes puede terminar el convenio con aviso previo. Las operaciones en curso se liquidan y las obligaciones del usuario no se alteran.",
        f"<strong>Ley aplicable.</strong> Rige la ley de {n} y las autoridades de consumo y de datos de ese país.",
    ]

    return [
        ("terminos", "Términos y condiciones de uso", f"Base: {consumo} · {firma}", terminos),
        ("credito", "Contrato marco de crédito y pagaré electrónico", f"Base: {consumo} · {tope}", credito),
        ("privacidad", "Política de privacidad y datos personales", f"Base: {datos}", privacidad),
        ("pagos", "Política de pagos, cobros y comisiones", f"Base: {cobro} · {aml}", pagos),
        ("riesgo", "Aviso de riesgo y consentimiento informado", f"Base: {consumo}", riesgo),
        ("afiliacion", "Contrato de afiliación para comercios, franquicias y socios", f"Base: {consumo} · {datos}", afiliacion),
    ]


def fila(etiqueta, valor):
    return f"""            <div class="flex flex-col gap-gutter-xs py-gutter-sm border-b border-light-outline-variant last:border-0">
              <span class="font-label text-label-sm text-light-on-surface-variant">{e(etiqueta)}</span>
              <span class="text-body-md text-light-on-surface">{valor}</span>
            </div>"""


def pagina(p):
    docs = documentos(p)
    estado_texto, estado_clase = ESTADOS[p["estado"]]
    conf_texto, conf_clase = CONFIANZA[p["confianza"]]

    opciones = "\n".join(
        f'<option value="{q["iso"]}.html"{" selected" if q["iso"] == p["iso"] else ""}>{e(q["nombre"])} ({q["iso"].upper()})</option>'
        for q in sorted(PAISES, key=lambda x: x["nombre"])
    )

    indice_docs = "\n".join(
        f'<a href="#{d[0]}" class="text-label-lg text-brand-blue hover:text-brand-cyan">{e(d[1])}</a>'
        for d in docs
    )

    cuerpo_docs = "\n".join(bloque_documento(d[0], d[1], d[2], d[3]) for d in docs)

    clausulas_pais = "\n".join(
        f"""          <li class="flex gap-gutter-sm">
            <span class="material-symbols-outlined text-brand-cyan text-[18px]" aria-hidden="true">gavel</span>
            <span class="text-body-md text-light-on-surface-variant">{c}</span>
          </li>"""
        for c in p["clausulas"]
    )

    ficha = "\n".join(
        [
            fila("Moneda y pagos", e(p["moneda"])),
            fila("Regulador financiero", e(p["regulador"])),
            fila("Autoridad de consumo", e(p["consumo_autoridad"])),
            fila("Autoridad de datos", e(p["datos_autoridad"])),
            fila("Norma de consumo", e(p["ley_consumo"])),
            fila("Norma de datos", e(p["ley_datos"])),
            fila("Firma electrónica", e(p["ley_firma"])),
            fila("Cobro y mora", e(p["ley_cobro"])),
            fila("Antilavado", e(p["aml"])),
            fila("Tope o límite de costo", e(p["tope"])),
            fila("Canal de reclamos", e(p["reclamos"])),
        ]
    )

    aviso_estado = ""
    if p["estado"] != "operativo":
        aviso_estado = f"""      <section class="bg-warning-container text-on-warning-container rounded-lg p-gutter-lg flex items-start gap-gutter-md">
        <span class="material-symbols-outlined" aria-hidden="true">public_off</span>
        <p class="text-body-sm">
          <strong>{e(estado_texto)}.</strong> Antes de habilitar el servicio en {e(p["nombre"])} hace falta confirmar
          sanciones, canales de pago y licencias locales. El texto de esta página es un modelo de trabajo,
          no una autorización para operar.
        </p>
      </section>"""

    return f"""{cabeza(f"Documentos legales · {p['nombre']} — Recashea", f"Términos, contrato de crédito, privacidad, pagos, riesgo y afiliación adaptados a {p['nombre']}.")}
  <body class="bg-light-surface text-light-on-surface font-body antialiased">
    <header class="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur border-b border-light-outline-variant">
      <div class="max-w-[900px] mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        <a href="index.html" class="flex items-center gap-gutter-sm text-light-on-surface-variant hover:text-brand-cyan">
          <span class="material-symbols-outlined" aria-hidden="true">arrow_back</span>
          <span class="font-label text-label-lg">Todos los países</span>
        </a>
        <label class="flex items-center gap-gutter-sm">
          <span class="sr-only">Cambiar de país</span>
          <select onchange="location.href=this.value" class="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-sm">
{opciones}
          </select>
        </label>
      </div>
    </header>

    <main class="max-w-[900px] mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">

      <section class="bg-brand-cyan text-on-brand-cyan rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
        <div class="flex flex-wrap items-center gap-gutter-sm">
          <span class="w-12 h-12 rounded-lg bg-white/20 grid place-items-center font-mono text-mono-md tracking-wide" aria-hidden="true">{p['iso'].upper()}</span>
          <h1 class="font-display text-display-lg-mobile">Documentos legales · {e(p['nombre'])}</h1>
        </div>
        <p class="text-body-md text-on-brand-cyan/85 max-w-[62ch]">
          Seis documentos adaptados al sistema jurídico de {e(p['nombre'])}, construidos sobre el modelo
          venezolano de Recashea. Versión {VIGENCIA}.
        </p>
        <div class="flex flex-wrap gap-gutter-sm">
          <span class="inline-flex items-center gap-gutter-xs {estado_clase} px-gutter-md py-gutter-xs rounded-full text-label-sm">{e(estado_texto)}</span>
          <span class="inline-flex items-center gap-gutter-xs {conf_clase} px-gutter-md py-gutter-xs rounded-full text-label-sm">{e(conf_texto)}</span>
          <span class="inline-flex items-center gap-gutter-xs bg-white/15 px-gutter-md py-gutter-xs rounded-full text-label-sm">6 documentos</span>
        </div>
      </section>

      <section class="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex items-start gap-gutter-md">
        <span class="material-symbols-outlined text-warning" aria-hidden="true">info</span>
        <p class="text-body-sm text-light-on-surface-variant">
          <strong>Modelo de trabajo.</strong> Estos textos son plantillas técnico-jurídicas. Para que tengan
          fuerza ejecutiva en {e(p['nombre'])} deben revisarse con un abogado local, completarse los datos
          registrales de la sociedad y verificarse las tasas y licencias vigentes a la fecha de uso.
        </p>
      </section>

{aviso_estado}

      <section class="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-sm">
        <h2 class="font-headline text-headline-md text-light-on-surface">Ficha regulatoria</h2>
        <div class="flex flex-col">
{ficha}
        </div>
      </section>

      <nav aria-label="Documentos de este país" class="flex flex-col gap-gutter-sm">
        <h2 class="font-headline text-headline-sm text-light-on-surface">Contenido</h2>
        <div class="flex flex-wrap gap-gutter-md">
{indice_docs}
        </div>
      </nav>

{cuerpo_docs}

      <section class="bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
        <h2 class="font-headline text-headline-md text-light-on-surface">Cláusulas específicas de {e(p['nombre'])}</h2>
        <ul class="flex flex-col gap-gutter-sm">
{clausulas_pais}
        </ul>
      </section>

      <section class="bg-light-surface-container rounded-xl p-gutter-xl flex flex-col gap-gutter-sm">
        <h2 class="font-headline text-headline-sm text-light-on-surface">Cómo se mantiene vigente</h2>
        <p class="text-body-sm text-light-on-surface-variant">
          Cada cambio normativo se revisa trimestralmente. La fecha de versión, el responsable de
          cumplimiento y el registro de cambios se publican en esta misma página. Si una norma local
          cambia, prevalece la norma sobre el modelo.
        </p>
        <p class="text-body-sm text-light-on-surface-variant">
          Documento generado el 14 de diciembre de 2026 · Versión {VIGENCIA} · Recashea.
        </p>
      </section>
    </main>
  </body>
</html>
"""


def indice():
    operativos = sum(1 for p in PAISES if p["estado"] == "operativo")
    restringidos = sum(1 for p in PAISES if p["estado"] == "restringido")
    no_disp = sum(1 for p in PAISES if p["estado"] == "no disponible")

    tarjetas = []
    for p in sorted(PAISES, key=lambda x: x["nombre"]):
        estado_texto, estado_clase = ESTADOS[p["estado"]]
        conf_texto, conf_clase = CONFIANZA[p["confianza"]]
        tarjetas.append(
            f"""        <a href="{p['iso']}.html" class="group bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm transition-all duration-state-change hover:border-brand-cyan hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]">
          <div class="flex items-start justify-between gap-gutter-sm">
            <span class="w-10 h-10 rounded-md bg-light-surface-container text-brand-blue grid place-items-center font-mono text-mono-sm tracking-wide" aria-hidden="true">{p['iso'].upper()}</span>
            <span class="{estado_clase} px-gutter-sm py-gutter-xs rounded-full text-label-sm">{e(estado_texto)}</span>
          </div>
          <span class="font-title text-title-md text-light-on-surface">{e(p['nombre'])}</span>
          <span class="text-body-sm text-light-on-surface-variant">{e(p['regulador'])}</span>
          <span class="{conf_clase} px-gutter-sm py-gutter-xs rounded-full text-label-sm w-fit">{e(conf_texto)}</span>
          <span class="font-label text-label-lg text-brand-blue group-hover:text-brand-cyan">Abrir documentos</span>
        </a>"""
        )

    return f"""{cabeza("Documentos legales por país — Recashea", "Términos, contrato de crédito, privacidad, pagos, riesgo y afiliación adaptados a cada país donde opera Recashea.")}
  <body class="bg-light-surface text-light-on-surface font-body antialiased">
    <header class="sticky top-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur border-b border-light-outline-variant">
      <div class="max-w-[1120px] mx-auto px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-lg">
        <a href="../index.html" class="flex items-center gap-gutter-sm text-light-on-surface-variant hover:text-brand-cyan">
          <span class="material-symbols-outlined" aria-hidden="true">arrow_back</span>
          <span class="font-label text-label-lg">Volver al índice</span>
        </a>
        <span class="font-label text-label-sm text-light-on-surface-variant">{len(PAISES)} países · 6 documentos cada uno</span>
      </div>
    </header>

    <main class="max-w-[1120px] mx-auto px-gutter-xl py-section flex flex-col gap-section">
      <section class="bg-brand-cyan text-on-brand-cyan rounded-xl p-section flex flex-col gap-gutter-md">
        <span class="font-label text-label-sm uppercase tracking-[0.14em] text-on-brand-cyan/80">Marco legal multipaís</span>
        <h1 class="font-display text-display-lg">Documentos legales para cada país</h1>
        <p class="text-body-md text-on-brand-cyan/90 max-w-[68ch]">
          El modelo venezolano de Recashea sirve de base. Para cada país se ajustan la autoridad
          financiera, la ley de consumo, la ley de datos, la firma electrónica, el tope de costo, el
          cobro y el antilavado. Seis documentos por país, con la misma estructura y las cláusulas
          locales al final.
        </p>
        <div class="flex flex-wrap gap-gutter-sm">
          <span class="bg-white/15 px-gutter-md py-gutter-xs rounded-full text-label-sm">{operativos} operativos</span>
          <span class="bg-white/15 px-gutter-md py-gutter-xs rounded-full text-label-sm">{restringidos} con restricciones</span>
          <span class="bg-white/15 px-gutter-md py-gutter-xs rounded-full text-label-sm">{no_disp} no disponible</span>
          <span class="bg-white/15 px-gutter-md py-gutter-xs rounded-full text-label-sm">Versión {VIGENCIA}</span>
        </div>
      </section>

      <section class="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex items-start gap-gutter-md">
        <span class="material-symbols-outlined text-warning" aria-hidden="true">info</span>
        <p class="text-body-sm text-light-on-surface-variant">
          <strong>Advertencia.</strong> Son plantillas de trabajo, no asesoría legal. Cada país exige
          revisión de un abogado local, registro de la sociedad y verificación de licencias antes de
          operar con dinero real. Donde la base normativa no está confirmada se marca con su nivel de
          confianza.
        </p>
      </section>

      <section class="flex flex-col gap-gutter-lg">
        <h2 class="font-headline text-headline-md text-light-on-surface">Elige el país</h2>
        <div class="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
{chr(10).join(tarjetas)}
        </div>
      </section>

      <section class="bg-light-surface-container rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
        <h2 class="font-headline text-headline-md text-light-on-surface">Qué contiene cada país</h2>
        <div class="grid gap-gutter-md sm:grid-cols-2">
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-lg text-light-on-surface">Términos y condiciones</span>
            <span class="text-body-sm text-light-on-surface-variant">Registro, KYC, precio, obligaciones, reclamos y jurisdicción.</span>
          </div>
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-lg text-light-on-surface">Contrato de crédito</span>
            <span class="text-body-sm text-light-on-surface-variant">Objeto, plan de pagos, mora, garantías y evidencia electrónica.</span>
          </div>
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-lg text-light-on-surface">Privacidad</span>
            <span class="text-body-sm text-light-on-surface-variant">Datos tratados, base legal, derechos y transferencias.</span>
          </div>
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-lg text-light-on-surface">Pagos y cobros</span>
            <span class="text-body-sm text-light-on-surface-variant">Medios, moneda, liquidación, cobranza y antilavado.</span>
          </div>
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-lg text-light-on-surface">Aviso de riesgo</span>
            <span class="text-body-sm text-light-on-surface-variant">Costo, sobreendeudamiento, mora y límites del token.</span>
          </div>
          <div class="flex flex-col gap-gutter-xs">
            <span class="font-label text-label-lg text-light-on-surface">Afiliación</span>
            <span class="text-body-sm text-light-on-surface-variant">Comercios, franquicias y socios: comisión y obligaciones.</span>
          </div>
        </div>
      </section>
    </main>
  </body>
</html>
"""


def main():
    DESTINO.mkdir(parents=True, exist_ok=True)
    for p in PAISES:
        (DESTINO / f"{p['iso']}.html").write_text(pagina(p), encoding="utf-8")
        print(f"legal/{p['iso']}.html · {p['nombre']}")
    (DESTINO / "index.html").write_text(indice(), encoding="utf-8")
    print("legal/index.html")


if __name__ == "__main__":
    main()

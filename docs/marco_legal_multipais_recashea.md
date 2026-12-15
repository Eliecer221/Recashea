# Marco legal multipaís de Recashea

Este documento explica cómo se adaptan los documentos legales de Recashea a cada país y qué
falta revisar antes de operar con dinero real. Las páginas viven en `legal/` y se generan con
`tools/legal_gen.py` a partir de `tools/legal_data.py`.

## Método

El modelo venezolano (`docs/contrato_marco_tripartito_recashea.md`,
`docs/contrato_de_franquicia_y_socios_promotores_30_neto_recashea.md` y
`docs/paquete_legal_de_constituci_n_y_registro_recashea.c.a..md`) es la base. Para cada país se
reemplazan seis puntos y se agregan cláusulas locales:

1. **Regulador financiero.** Quién autoriza u supervisa el crédito y los pagos.
2. **Ley de consumo.** Qué información obligatoria, retracto o revocación aplica.
3. **Ley de datos.** Base jurídica, derechos del titular y autoridad de control.
4. **Firma electrónica.** Qué norma da valor probatorio al contrato y al sello de tiempo.
5. **Tope o límite de costo.** Tasa de usura, TAE, CAT, CAE, PSK o prohibición de interés.
6. **Cobro y antilavado.** Límites de cobranza y autoridad de reporte.

Con eso se generan seis documentos por país, con la misma estructura:

| Documento | Cláusulas | Qué resuelve |
| --- | --- | --- |
| Términos y condiciones | 13 | Registro, KYC, precio, obligaciones, reclamos, jurisdicción |
| Contrato de crédito y pagaré electrónico | 12 | Objeto, plan, mora, garantías, evidencia |
| Privacidad y datos personales | 10 | Datos, base legal, derechos, transferencias |
| Pagos, cobros y comisiones | 9 | Medios, moneda, liquidación, cobranza, AML |
| Aviso de riesgo | 8 | Costo, sobreendeudamiento, mora, límites del token |
| Afiliación de comercios y socios | 10 | Comisión, obligaciones, contracargos, marca |

## Matriz de países

| País | Regulador | Norma de consumo | Tope o límite | Estado | Confianza |
| --- | --- | --- | --- | --- | --- |
| Alemania | BaFin | BGB §§ 491-505 (Verbraucherdarlehensvertrag) y PAngV | Sollzins y effektiver Jahreszins informados; usura según § 138 BGB | operativo | alta |
| Argentina | Banco Central de la República Argentina (BCRA) | Ley 24.240 y Código Civil y Comercial | CFT máxima informada por el BCRA y límites de la Ley 25.065 | operativo | alta |
| Brasil | Banco Central do Brasil (BACEN) | Código de Defesa do Consumidor (Lei 8.078/1990) y Lei 14.181/2021 | juros com transparência; o CDC veda vantagem manifestamente excessiva | operativo | alta |
| Chile | Comisión para el Mercado Financiero (CMF) | Ley 19.496 y Ley 21.398 | CAE y CTAE informados; límites de la Ley 18.010 para operaciones no bancarias | operativo | alta |
| China | Banco Popular de China (PBOC) y NFRA | Ley de Protección de los Derechos del Consumidor (1993, rev. 2013) | tope del 4× LPR para préstamos privados y tasas de instituciones supervisadas | operativo | media |
| Colombia | Superintendencia Financiera de Colombia (SFC) | Ley 1480 de 2011 (Estatuto del Consumidor) | tasa de usura certificada cada mes por la SFC | operativo | alta |
| Corea del Norte | Banco Central de la República Popular Democrática de Corea | no aplicable | no aplicable | no disponible | baja |
| Corea del Sur | Financial Services Commission (FSC) y Financial Supervisory Service (FSS) | 대부업법 (Ley de préstamos) y 약관규제법 | tope legal del 20 % anual (대부업법) | operativo | media |
| Cuba | Banco Central de Cuba (BCC) | normativa del MINCIN y Código de Comercio; no existe una ley integral de protección al consumidor | tasas fijadas por el BCC; el crédito al consumo privado es limitado | restringido | baja |
| Ecuador | Banco Central del Ecuador (BCE) y Superintendencia de Bancos | Ley Orgánica de Defensa del Consumidor (2000) | tasas máximas fijadas por el BCE | operativo | media |
| Emiratos Árabes Unidos | Central Bank of the UAE (CBUAE) | Federal Law 15/2020 de protección al consumidor | tasas conforme a CBUAE, con divulgación del coste | operativo | media |
| España | Banco de España y CNMV según el producto | RDL 1/2007 (LGDCU) y Ley 16/2011 de crédito al consumo | TAE y coste total informados; control judicial de la usura | operativo | alta |
| Estados Unidos | CFPB, FTC y reguladores estatales (licencias NMLS) | TILA/Regulation Z, FCRA y UDAAP (Dodd-Frank §§ 1031 y 1036) | límites de usura por estado y divulgación APR exigida por TILA | operativo | alta |
| Francia | ACPR (Banque de France) | Code de la consommation (L312-1 y ss.) y loi Hamon | taux d'usure publicado por la Banque de France y TAEG | operativo | alta |
| India | Reserve Bank of India (RBI) | Consumer Protection Act 2019 | tasas con divulgación de APR; topes estatales de usura | operativo | media |
| Irán | Banco Central de Irán (CBI) | Ley de Protección al Consumidor (2009) | prohibición de riba: el contrato debe estructurarse como murabaha, musharakah o ijarah con tasas de beneficio aprobadas por el CBI | restringido | baja |
| Italia | Banca d'Italia y CONSOB según el producto | Codice del consumo (D.Lgs. 206/2005) y D.Lgs. 141/2010 | TAN y TAEG con limite di usura trimestrale | operativo | alta |
| México | Comisión Nacional Bancaria y de Valores (CNBV) y Banco de México | Ley Federal de Protección al Consumidor | CAT informado; tasas pactadas con disclosure ante Banxico | operativo | alta |
| Nigeria | Central Bank of Nigeria (CBN) | FCCPA 2018 | tasas con divulgación; topes estatales de usura | operativo | media |
| Panamá | Superintendencia de Bancos de Panamá (SBP) | Ley 45 de 2007 | tasas pactadas con disclosure; límites de la SBP para bancos | operativo | media |
| Perú | Superintendencia de Banca, Seguros y AFP (SBS) | Ley 29571 (Código de Protección y Defensa del Consumidor) | TCEA informada con transparencia; libertad de tasas con deber de información | operativo | alta |
| Portugal | Banco de Portugal | Lei 24/96 e DL 133/2009 (crédito ao consumo) | TAEG divulgada e limites do Banco de Portugal | operativo | alta |
| Reino Unido | Financial Conduct Authority (FCA) y Payment Systems Regulator | Consumer Credit Act 1974, Consumer Rights Act 2015 y FCA Handbook (CONC) | price caps de la FCA para crédito de alto costo y divulgación de APR | operativo | alta |
| República Dominicana | Banco Central de la República Dominicana y Superintendencia de Bancos | Ley 358-05 | tasas de mercado con disclosure; límites para microcrédito | operativo | media |
| Rusia | Banco de Rusia (ЦБ РФ) | Ley 353-ФЗ de crédito al consumidor y Ley 2300-1 | PSK (costo total del préstamo) con límites trimestrales del Banco de Rusia | operativo | media |
| Sudáfrica | National Credit Regulator (NCR) y South African Reserve Bank | National Credit Act 34/2005 y Consumer Protection Act 68/2008 | tasas máximas por categoría de crédito según la NCA | operativo | media |
| Venezuela | Banco Central de Venezuela (BCV) y SUDEBAN | Ley Orgánica de Protección al Consumidor y Ley Orgánica de Precios Justos | tasas activas máximas del BCV y recargos autorizados por SUDEBAN | operativo | alta |

Estados: **operativo** (texto listo para revisión local), **restringido** (requiere confirmar
sanciones, pagos o licencias antes de habilitar) y **no disponible** (no se ofrece el servicio).

Confianza: **alta** (base normativa verificada), **media** (requiere confirmación local) y
**baja** (requiere estudio local previo).

## Límites duros por país

- **Corea del Norte:** no disponible. Las resoluciones 1718 y siguientes del Consejo de Seguridad
  restringen servicios financieros y transferencias.
- **Cuba e Irán:** restringidos. No hay ley integral de datos (Cuba) y rige la prohibición de
  riba con estructura murabaha, musharakah o ijarah (Irán). Además hay sanciones que afectan
  pagos internacionales.
- **Corea del Sur:** la tasa no puede superar el 20 % anual y hay que registrarse como
  prestamista ante el gobierno local.
- **China:** el tope del 4× LPR limita el costo real anualizado en préstamos entre particulares.
- **Estados Unidos:** se necesita licencia estatal de préstamo en cada estado y divulgación TILA.
- **Unión Europea, Reino Unido, Brasil y México:** el retracto o revocación de 14, 14, 7 y 5 días
  respectivamente es obligatorio y no se puede renunciar.
- **Perú, Chile, Colombia y México:** el libro de reclamaciones o el registro del contrato de
  adhesión son requisitos operativos, no formalidades.

## Antes de operar en un país

1. Constituir o registrar la sociedad local y obtener el identificador fiscal.
2. Confirmar si la actividad exige licencia de crédito, de pagos o de cambio de divisas.
3. Verificar el tope de costo vigente a la fecha y cargarlo en la app.
4. Inscribir la base de datos o el contrato de adhesión donde la norma lo exija.
5. Contratar un proveedor de firma electrónica reconocido en el país.
6. Publicar el aviso de privacidad, el libro de reclamaciones y el canal de atención.
7. Configurar el reporte a la autoridad de antilavado y el manual de prevención.
8. Revisar sanciones y listas restrictivas antes de cada país nuevo.
9. Ajustar moneda, medios de pago y calendario de liquidación.
10. Validar el paquete completo con un abogado local y dejar constancia de la revisión.

## Nota sobre nombres de leyes

Los nombres de normas de escrituras no latinas se romanizan para que la página se lea sin
depender de fuentes especiales: por ejemplo, la ley coreana de préstamos aparece como
Daebu-eopbeop y la de privacidad como Gaein-jeongbo-bo-ho-beop. El nombre oficial en el idioma
local se conserva en el expediente de revisión con el abogado del país.

## Cómo agregar un país

1. Abre `tools/legal_data.py` y agrega un diccionario con los campos del modelo.
2. Ejecuta `python3 tools/legal_gen.py`.
3. Revisa `legal/<iso>.html` y el índice `legal/index.html`.

## Aviso

Estos documentos son plantillas de trabajo, no asesoría legal. Ningún texto de este repositorio
habilita a operar en un país: eso depende de la licencia, el registro y la revisión profesional
correspondientes. Las fechas, tasas y autoridades deben confirmarse a la fecha de uso.

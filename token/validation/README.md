# Paquete de validación de Recashea Coin (RCSHEA) en Polygon

Todo lo que una institución revisa antes de aceptar un token, ordenado, con el estado real de
cada punto. Lo que no está hecho se dice; no se marca como aprobado.

## Emisión y duración

El análisis del tope anual y del halving, con las cuentas de cuánto dura el fondo, está en
`emision-y-duracion.md`.

## Guardias anti bot y anti ballena

Las reglas de límites y el bloqueo de venta de 20 años están en
`anti-bot-ballenas.md`, con los números y con la explicación de por qué exigen desplegar V2:
el token actual es inmutable.

## Despliegue en producción

| Dato | Valor |
| --- | --- |
| Red | Polygon (137) |
| Token | `0x8f9f657cc5e8c664b4def161fb1cf2a3c220753c` |
| Nombre y símbolo | Recashea Coin · RCSHEA · 18 decimales |
| Suministro inicial | 1.000.000 RCSHEA en el fondo del contrato |
| Dueño, tesorería y oráculo | `0xb8AE095350e8B141204b4bD61894be08EFed54fc` |
| Tx de despliegue | `0xf52ba92aecbb6eab5bb4154d0f9618335c5e6a93e828bf2d7d36c6800c7a6ff3` |
| Registro | `0x6029ba34f884b1410e002a3555a39ea3283eeee0` |
| Tx del registro | `0x6847b7317763872c6b2082c5253c2f20a5a188e2bb46b3304fe6a05e7f99df74` |
| Código verificado | Sí, token y registro, solc 0.8.24, optimizer 200, paris, MIT |
| Verificación independiente | Sourcify: exact match en runtime y creation para ambos |
| Estado del registro | 0 validadores · quórum 2 · 0 tokens anotados |

Verificado con `scripts/verify.js` contra la cadena: 23 comprobaciones correctas, 0 fallos.
Los dos avisos son esperados: el registro todavía no tiene atestaciones y Polygonscan aún no
indexa el token como activo porque no ha habido transferencias.

### Lo que falta, y quién lo firma

1. **Anotar el token en el registro** — lo firma el dueño desde `deploy.html`, paso 5.
2. **Cargar validadores y quórum** — misma transacción, misma wallet.
3. **Atestaciones** — las firma cada institución desde su propia wallet.
4. **Auditoría externa** — se contrata; no se firma.

## Qué existe hoy

| Pieza | Dónde | Estado |
| --- | --- | --- |
| Token ERC-20 con emisión firmada | `contracts/RecasheaCoin.sol` | Listo, 18 pruebas |
| Registro de validación con quórum | `contracts/RecasheaTokenRegistry.sol` | Listo, 9 pruebas |
| Compilación reproducible | `scripts/compile.js` | solc 0.8.24, optimizer 200, evm paris |
| Verificación automática | `scripts/verify.js` | 21 comprobaciones, 0 fallos en local |
| Página pública de validación | `validacion.html` | Lee la cadena sin claves |
| Despliegue guiado | `deploy.html` | Token + registro desde la wallet |

## Cómo se valida el token

### 1. Verificación del código en Polygonscan

1. Despliega el token desde `deploy.html` con la wallet del proyecto.
2. Copia la dirección y abre `https://polygonscan.com/verifyContract?a=<direccion>`.
3. Elige **Solidity (Standard-Json-Input)** y sube `artifacts/standard-input.json`.
4. Compilador: `v0.8.24+commit.e11b9ed9`. Optimización: **sí**, 200 corridas. EVM: **paris**.
   Licencia: **MIT**.
5. Si el constructor pidió argumentos, la página los pide en texto ABI; `deploy.js` los muestra
   en el resultado del despliegue.
6. Verifica también el registro con `artifacts/standard-input-registry.json` y la misma
   configuración.

Sin este paso, ninguna institución considera el token: el bytecode sin fuente es una caja negra.

### 2. Validación automática con la API de Polygonscan

```bash
cd token
TOKEN_ADDRESS=0x... \
REGISTRY_ADDRESS=0x... \
POLYGON_API_KEY=$Apikeypolygon \
node scripts/verify.js
```

Comprueba red, bytecode, nombre, símbolo RCSHEA, decimales, suministro, fondo de recompensas,
dueño, tesorería, oráculo, pausa, uso cerrado, topes, halving, metadata del compilador,
verificación en Polygonscan, reconocimiento del token y quórum del registro. Escribe
`validation/report.json` y `validation/reporte.md`.

La clave nunca se publica: la página `validacion.html` consulta la cadena directamente y no
incluye la API key.

### 3. Registro de instituciones validadoras

`RecasheaTokenRegistry` deja constancia on-chain de quién validó qué:

1. El dueño despliega el registro.
2. Agrega las direcciones de las instituciones validadoras (`addValidator`).
3. Fija el quórum (`setRequiredAttestations`).
4. Registra el token con el hash de auditoría (`registerToken`).
5. Cada institución firma su atestación desde su propia wallet (`attest`).
6. El token queda validado cuando alcanza el quórum. Cualquier institución puede retirar su
   atestación (`revokeAttestation`) y la validación baja sola.

Nadie puede atestar dos veces ni fuera del padrón de validadores, y el dueño no puede fabricar
atestaciones ajenas: cada una exige la firma de esa institución.

## Instituciones y qué pide cada una

### Auditoras de contrato

CertiK, Hacken, OpenZeppelin, Trail of Bits, Quantstamp, SlowMist. Piden repositorio, commit
exacto, compilador y settings, direcciones desplegadas, alcance, y una lista de riesgos
conocidos. Este repositorio ya entrega lo primero; falta contratar y pagar la auditoría. Un
informe de autoauditoría como el de `autoauditoria.md` acelera el trabajo, no lo sustituye.

### Exploradores y agregadores de datos

Polygonscan (verificación de fuente), CoinGecko y CoinMarketCap (listado), DexScreener y
DexTools (pares). Todos exigen contrato verificado, sitio con información del token, suministro
auditable y, si hay mercado, liquidez y pares reales.

### Exchanges y custodios

Piden KYB de la sociedad, políticas de antilavado, prueba de titularidad de las direcciones,
lista de riesgos del token y, en la Unión Europea, libro blanco conforme a MiCA. También revisan
si el token se puede transferir libremente: un token de uso cerrado no cumple los requisitos de
listado negociable.

### Autoridades por país

- **Venezuela:** SUNACRIP para actividades con criptoactivos.
- **Unión Europea:** MiCA, notificación del libro blanco a la autoridad nacional y, si se prestan
  servicios, licencia de proveedor de servicios de criptoactivos.
- **Estados Unidos:** registro FinCEN si hay transmisión de valor y licencias estatales.
- **Reino Unido:** registro en la FCA para actividades reguladas.
- **Suiza:** FINMA según el tipo de token; este diseño se acerca a un token de utilidad cerrado.

## El conflicto que hay que decidir antes de lanzar

El diseño actual es de **uso cerrado**: `transfersRestricted = true`, solo paga deuda y compras
en tiendas afiliadas, y no se vende. Eso protege a los usuarios y evita prometer una inversión,
pero **no es compatible con listar el token en un exchange ni con venderlo al público**.

Hay dos caminos y no se puede tener los dos a la vez:

1. **Mantener el uso cerrado.** No se busca listado negociable. Se valida el contrato, se
   publican las atestaciones y el token opera como vale interno. Es el camino coherente con el
   documento `docs/recashea_coin_y_uso_cerrado.md`.
2. **Abrir transferencias y buscar mercado.** Exige MiCA o licencia equivalente, libro blanco,
   auditoría externa, políticas de mercado y aceptar que el token pasa a ser un activo negociable
   con obligaciones de divulgación.

Abrir transferencias sin cumplir lo segundo es el error que convierte un proyecto en un problema
legal. La decisión es del equipo, no del contrato.

## Antes de decir "lanzado"

- [ ] Contrato desplegado en Polygon con la wallet del proyecto.
- [ ] Código verificado en Polygonscan (token y registro).
- [ ] `scripts/verify.js` con 0 fallos y el reporte guardado.
- [ ] Registro desplegado, validadores cargados y token registrado.
- [ ] Al menos dos instituciones con atestación firmada.
- [ ] Auditoría externa contratada y publicada.
- [ ] Decisión escrita sobre uso cerrado o mercado abierto.
- [ ] Revisión legal del país de operación.
- [ ] Aviso de riesgo y términos publicados en la app.

Los primeros cinco dependen de este repositorio. Los últimos cuatro, no.

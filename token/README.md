# Recashea Coin (RCSHEA)

Token ERC-20 con recompensas de minería firmadas por un oráculo. El despliegue lo hace el
usuario desde su propia wallet con un enlace; el servidor nunca ve claves privadas.

**Uso cerrado:** RCSHEA no se vende ni se cambia por dinero. Sirve para dos cosas y solo dos:
pagar la deuda del usuario en Recashea y comprar en tiendas afiliadas. Cada uso quema el token.

## Lanzamiento

La lista de comprobación completa, con los valores recomendados y la decisión pendiente entre
V1 y V2, está en `lanzamiento.md`.

## Qué token usa la web

`config.json` es el único sitio donde se elige el token. `app.html`, `validacion.html` y
`lanzar.html` lo leen para saber dirección, artefacto y registro:

```json
{ "token": "0x020FEa…421E", "artifact": "artifacts/TokenV2.json", "registry": "0x6029…eeee0" }
```

Si una persona ya tenía una dirección guardada en su navegador, esa manda. El V1 sigue accesible
pegando `0x8f9f657cc5e8c664b4def161fb1cf2a3c220753c`.

`config.json` también lleva los valores esperados del token. La página de validación y la consola
comparan contra ellos, así que las dos no pueden decir cosas distintas.

El relé de firmas firma para un contrato concreto: su `CONTRACT_ADDRESS` tiene que apuntar al
token en uso y `CHAIN_ID=137`. Si se queda apuntando al V1, los cobros en el V2 revierten con
`InvalidSignature`.

## Despliegue V2 (Polygon 137)

| Dato | Valor |
| --- | --- |
| Contrato | `0x020FEa78C934620240e1f07C99C09891067C421E` |
| Transacción | `0xb06fa6d4…6c83b1` (bloque 99067678) |
| Dueño, tesorería y oráculo | `0xb8AE095350e8B141204b4bD61894be08EFed54fc` |
| Halving | 1.825 días |
| Guardias | 2 % por cartera, 0,5 % por operación, 60 s entre compras |
| Bloqueo de venta | 20 años (630.720.000 s) |
| Comercio | cerrado (`tradingStart = 0`) |
| Polygonscan | verificado |
| Sourcify | exact match |
| Comprobaciones en cadena | 21 de 21 |

Los datos completos están en `deployment-v2.json`. El registro de validación sigue apuntando al
token V1 hasta que el dueño anote el V2.

## Despliegue anterior (V1, Polygon 137)

| Contrato | Dirección |
| --- | --- |
| Recashea Coin (RCSHEA) | `0x8f9f657cc5e8c664b4def161fb1cf2a3c220753c` |
| Registro de validación | `0x6029ba34f884b1410e002a3555a39ea3283eeee0` |

Código verificado en Polygonscan para ambos. Dueño, tesorería y oráculo:
`0xb8AE095350e8B141204b4bD61894be08EFed54fc`. Los datos completos, con transacciones y
bloques, están en `deployment.json`.

## Piezas

| Pieza | Archivo | Qué hace |
| --- | --- | --- |
| Contrato | `contracts/RecasheaCoin.sol` | ERC-20 + recompensas EIP-712 + canjes |
| Compilador | `scripts/compile.js` | Genera `artifacts/Token.json` y el JSON de verificación |
| Página de despliegue | `deploy.html` + `deploy.js` | Conecta MetaMask y despliega desde la wallet del usuario |
| App de uso | `app.html` + `app.js` | Minar, aplicar a deuda y pagar en tiendas |
| Relé | `relay/server.js` | Firma vales con la clave del oráculo (solo servidor) |
| Registro de validación | `contracts/RecasheaTokenRegistry.sol` | Token validado por quórum de instituciones |
| Versión con guardias | `contracts/RecasheaCoinV2.sol` | Anti bot, anti ballena y bloqueo de venta de 20 años |
| Verificación | `scripts/verify.js` | 21 comprobaciones contra Polygon y Polygonscan |
| Página de validación | `validacion.html` + `validacion.js` | Estado del token leído de la cadena |
| Pruebas | `test/` | 27 pruebas de contrato con Hardhat |

## Comandos

```bash
cd token
npm install
npm run compile      # compila con solc 0.8.24, optimizador 200, evm paris
npm test             # 18 pruebas
npm run relay        # relé de firmas (requiere .env)
```

El relé necesita:

```bash
cp .env.example .env
# edita REPORT_SIGNER_KEY, CONTRACT_ADDRESS, CHAIN_ID
```

## Flujo

1. Abres `token/deploy.html`, conectas MetaMask y eliges red: Amoy (80002) para ensayar,
   Polygon (137) para producción.
2. La página despliega `RecasheaCoin` con tus parámetros. Tú quedas como dueño
   (`Ownable2Step`).
3. Configuras el relé con la clave del oráculo y la dirección del contrato.
4. En `token/app.html` minas: el relé firma un vale EIP-712 y el contrato paga RCSHEA desde su
   fondo.
5. Con RCSHEA en la wallet puedes:
   - `payDebt(amount, receiptId)`: aplica RCSHEA a tu deuda y quema el token.
   - `payStore(store, amount, orderId)`: paga en una tienda afiliada y quema el token.

## Reglas del contrato

- Pesos: relé 5, tienda 8, uptime 1, llamada 10, reputación 3.
- `rewardFactor` por defecto 1e15: 27 unidades = 0,027 RCSHEA.
- Halving por intervalos configurables; tope anual de emisión y tope por cobro.
- Anti-replay por `reportHash` y por recibo de canje.
- Espera entre cobros por usuario.
- `pause`, `setReportSigner`, `setLimits`, `setTreasury`, `setTransfersRestricted`, `rescue`.
- Las transferencias libres están bloqueadas mientras `transfersRestricted` sea verdadero.

## Seguridad

- La clave del oráculo vive solo en el servidor del relé. Nunca en el navegador, nunca en el repo.
- El dueño del contrato es quien despliega. La IA y el servidor no tienen esa clave.
- Antes de usar Polygon (137), repite el flujo en Amoy y revisa el contrato.
- Desplegar un token no lo convierte en inversión ni garantiza precio.

## Verificación

`artifacts/standard-input.json` contiene el JSON estándar de solc para verificar el código en
el explorador: solc 0.8.24, optimizador 200 runs, evmVersion paris. El registro usa
`artifacts/standard-input-registry.json` con la misma configuración.

Verificación automática contra la cadena y contra Polygonscan:

```bash
TOKEN_ADDRESS=0x... REGISTRY_ADDRESS=0x... POLYGON_API_KEY=$Apikeypolygon node scripts/verify.js
```

Escribe `validation/report.json` y `validation/reporte.md`. Sin clave se omite la parte de
Polygonscan y el resto se comprueba igual.

## Registro de validación

`RecasheaTokenRegistry` guarda qué token está validado y qué instituciones lo validaron:

1. Se despliega el registro desde `deploy.html` (paso 5).
2. El dueño agrega validadores y fija el quórum.
3. Se registra el token con el hash de auditoría.
4. Cada institución firma su atestación desde su wallet.
5. La validación se activa al alcanzar el quórum y baja si alguien retira su atestación.

El paquete completo para instituciones, con el estado de cada requisito, está en
`validation/README.md`; la autoauditoría, en `validation/autoauditoria.md`.

## Uso cerrado y listado

El token nace con `transfersRestricted = true`: paga deuda y compras en tiendas afiliadas, no se
vende. Un token así no puede listarse como activo negociable. Abrir transferencias para buscar
mercado exige licencia (MiCA en la Unión Europea), libro blanco, auditoría externa y políticas de
mercado. La decisión está explicada en `validation/README.md` y no se toma por accidente.

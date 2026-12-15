# Recashea Coin (RSC)

Token ERC-20 con recompensas de minería firmadas por un oráculo. El despliegue lo hace el
usuario desde su propia wallet con un enlace; el servidor nunca ve claves privadas.

**Uso cerrado:** RSC no se vende ni se cambia por dinero. Sirve para dos cosas y solo dos:
pagar la deuda del usuario en Recashea y comprar en tiendas afiliadas. Cada uso quema el token.

## Piezas

| Pieza | Archivo | Qué hace |
| --- | --- | --- |
| Contrato | `contracts/RecasheaCoin.sol` | ERC-20 + recompensas EIP-712 + canjes |
| Compilador | `scripts/compile.js` | Genera `artifacts/Token.json` y el JSON de verificación |
| Página de despliegue | `deploy.html` + `deploy.js` | Conecta MetaMask y despliega desde la wallet del usuario |
| App de uso | `app.html` + `app.js` | Minar, aplicar a deuda y pagar en tiendas |
| Relé | `relay/server.js` | Firma vales con la clave del oráculo (solo servidor) |
| Pruebas | `test/RecasheaCoin.test.js` | 18 pruebas de contrato con Hardhat |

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
4. En `token/app.html` minas: el relé firma un vale EIP-712 y el contrato paga RSC desde su
   fondo.
5. Con RSC en la wallet puedes:
   - `payDebt(amount, receiptId)`: aplica RSC a tu deuda y quema el token.
   - `payStore(store, amount, orderId)`: paga en una tienda afiliada y quema el token.

## Reglas del contrato

- Pesos: relé 5, tienda 8, uptime 1, llamada 10, reputación 3.
- `rewardFactor` por defecto 1e15: 27 unidades = 0,027 RSC.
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
el explorador: solc 0.8.24, optimizador 200 runs, evmVersion paris.

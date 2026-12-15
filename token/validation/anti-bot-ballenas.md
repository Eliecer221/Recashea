# Anti bot, anti ballena y bloqueo de venta

## Lo que pediste y lo que se puede hacer

Pediste que un bot o una ballena pueda comprar todo lo que quiera, pero que no pueda vender en
20 años, para que el token no muera. Eso está implementado en `RecasheaCoinV2.sol`, con una
condición que hay que decir sin rodeos:

**El token que ya está en Polygon no se puede cambiar.** `0x8f9f…753c` quedó desplegado,
verificado e inmutable. Las reglas nuevas exigen desplegar V2 y volver a verificar. El V1 no
admite parches, y quien diga lo contrario está mintiendo.

## Las reglas de V2

| Regla | Valor | Qué evita |
| --- | --- | --- |
| Máximo por operación | 0,5 % del suministro = 5.000 RCSHEA | Compras de un solo golpe |
| Máximo por cartera | 2 % del suministro = 20.000 RCSHEA | Concentración en una dirección |
| Espera entre compras | 60 s por dirección | Barrido automatizado |
| Compradores con código | Rechazados | Bots contrato y sándwiches |
| Comercio cerrado por defecto | `tradingStart = 0` | Comprar antes de que lo decidas |
| Bloqueo de venta | 20 años = 630.720.000 s | Volcar lo comprado |

El bloqueo se aplica a **lo que entra desde un par de liquidez**, no a lo que se gana. Un
usuario que mina o recibe de la tesorería puede usar sus tokens de inmediato. Un comprador queda
marcado con `lockedUntil` y `lockedAmount`, y mientras el bloqueo esté activo solo puede:

- pagar deuda (`payDebt`, quema),
- pagar en tiendas afiliadas (`payStore`, quema),
- recibir de direcciones exentas.

No puede vender al par, no puede transferir a otra wallet y no puede mover el saldo bloqueado a
una dirección limpia para vender desde ahí. Los límites del dueño tienen tope duro: no puede
subir la cartera por encima del 10 % ni la operación por encima del 5 %, y no puede tocar el
bloqueo de 20 años, que es constante.

## Los números, calculados

- 20 años = 630.720.000 segundos.
- Con 2 % por cartera, llenar el suministro exige **50 carteras** coordinadas.
- Con 60 s entre compras, esas 50 carteras necesitan al menos 50 minutos y 50 transacciones
  distintas, cada una con su gas.
- Con 5.000 por operación, reunir 100.000 exige 20 operaciones.

Eso encarece el ataque, no lo hace imposible. Un actor con paciencia y capital puede repartir
compras entre cien wallets. Cualquier límite por cartera se salta con wallets nuevas; lo que
cambia es el costo y la huella on-chain, que es lo que después sirve para identificar al bot.

## La parte incómoda

Un comprador que no puede vender en 20 años **no va a comprar a precio de mercado**. Si nadie
puede salir, no hay precio: hay solo el valor de uso (pagar deuda, comprar en tiendas). Eso no
"evita que el token muera", evita que exista un mercado. Y son cosas distintas.

Hay dos caminos coherentes:

1. **Uso cerrado, sin mercado.** Nadie compra, nadie vende, el token circula como vale. Es lo
   que hace V1 hoy. Los guardias de V2 sobran porque no hay compradores.
2. **Uso cerrado con compradores institucionales.** Un comercio o una tienda compra RCSHEA para
   pagar a sus proveedores. Ahí el bloqueo de 20 años sí protege: impide que ese comprador
   vuelque el lote y hunda la referencia. Pero a ese comprador se le ofrece un precio fijo y un
   contrato, no un mercado.

Lo que no funciona es prometer a la vez "puedes comprar" y "no puedes vender en 20 años" a un
público minorista: eso no es un activo, es una trampa, y en MiCA o en la normativa de valores de
cualquier país se lee como oferta de inversión con restricción de salida.

## Estado

V2 está desplegado en `0x020FEa78C934620240e1f07C99C09891067C421E` con estas guardias activas y
verificado en Polygonscan y Sourcify. El comercio sigue cerrado: mientras `tradingStart` sea 0,
las reglas de compra no se aplican porque no hay compras.

## Si se despliega V2

1. `deploy.html`, versión V2, primero en Amoy.
2. Verificar con `artifacts/standard-input-v2.json`.
3. `setPair(par, true)` solo cuando exista el par real.
4. `openTrading(0)` es la única puerta: sin esa llamada nadie compra.
5. `setExempt` para tesorería y tiendas afiliadas.

Mientras `openTrading` no se llame, V2 se comporta como V1: cerrado.

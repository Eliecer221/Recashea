---
name: "Recashea Coin y su uso cerrado"
description: "Qué es RCSHEA, cómo se gana, para qué sirve y por qué no se puede vender ni cambiar por dinero."
---

## Qué es

Recashea Coin (RCSHEA) es un token ERC-20 en Polygon que se gana con la actividad del usuario
dentro de Recashea. No es dinero, no es una inversión y no tiene mercado: no se vende, no se
compra y no se cambia por efectivo.

Su único destino son dos usos, y cada uso quema el token:

1. **Pagar la deuda del usuario en Recashea.** El RCSHEA aplicado se descuenta del plan de cuotas.
2. **Comprar en tiendas afiliadas.** El RCSHEA aplicado se abona al comercio en su cuenta de cobro.

## Cómo se gana

| Actividad | Peso |
| --- | --- |
| Uso del relé | 5× |
| Compra en tienda afiliada | 8× |
| Uptime de la cuenta | 1× |
| Llamada o gestión completada | 10× |
| Reputación y pago a tiempo | 3× |

La recompensa se calcula como `unidades × peso × rewardFactor`, con halving por intervalos,
tope por cobro, espera entre cobros y tope anual de emisión. El oráculo firma un vale EIP-712
por cada cobro; el contrato verifica la firma y paga desde su propio fondo.

## Qué pasa al canjear

- `payDebt(monto, recibo)`: quema el RCSHEA del usuario y emite `DebtPaid`. El panel de
  administración concilia el recibo con la cuota.
- `payStore(tienda, monto, pedido)`: quema el RCSHEA del usuario y emite `StorePayment`. La tienda
  lo recibe como abono en su corte.

Cada recibo y cada pedido son de un solo uso. El token quemado desaparece de la oferta: no se
recicla ni vuelve al fondo.

## Por qué las transferencias están restringidas

El contrato nace con `transfersRestricted = true`. Solo se permite mover RCSHEA entre el usuario,
el contrato y la tesorería. Así se evita que el token termine usándose como medio de pago
paralelo o como activo especulativo. El dueño puede abrir las transferencias, pero hacerlo
rompe la promesa de uso cerrado y debe decidirse con criterio legal.

## Qué no promete

- No hay precio ni liquidez garantizada.
- No hay rendimiento financiero.
- No sustituye al bolívar ni al dólar: solo descuenta deuda o paga compras.
- No es un valor negociable ante la SUNAVAL ni un instrumento financiero.

## Advertencia

Prototipo con fines demostrativos. Antes de operar con dinero real hacen falta revisión legal
venezolana, tratamiento fiscal del canje, política de protección al consumidor y auditoría del
contrato. El despliegue en Polygon (137) es inmutable: los errores no se corrigen, se migran.

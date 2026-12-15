# Autoauditoría de Recashea Coin y del registro de validación

Informe de trabajo del equipo. No es una auditoría externa y no debe presentarse como tal.
Sirve para que un auditor contratado empiece con el mapa hecho.

## Alcance

| Contrato | Líneas | Responsabilidad |
| --- | --- | --- |
| `RecasheaCoin.sol` | ~330 | ERC-20 de uso cerrado con emisión firmada por oráculo |
| `RecasheaTokenRegistry.sol` | ~250 | Registro de token validado por quórum de instituciones |

Compilador: solc 0.8.24, optimizer 200, evm paris. Dependencias: OpenZeppelin 5.x
(`ERC20`, `Ownable2Step`, `Pausable`, `ReentrancyGuard`, `EIP712`, `ECDSA`, `SafeERC20`).

## Qué está probado

27 pruebas automatizadas, todas pasando:

- Despliegue con nombre, símbolo `RCSHEA`, 18 decimales y fondo en el contrato.
- Cobro de recompensa con vale firmado, y rechazo de firma ajena, vale caducado y vale repetido.
- Tope por cobro, espera entre cobros, pausa, halving y tope anual de emisión.
- Rotación del firmante del oráculo.
- Administración solo por el dueño y protección del token propio en el rescate.
- Cálculo de recompensa según los pesos publicados.
- Pago de deuda con quema de saldo y compra en tienda afiliada.
- Bloqueo de transferencias libres y apertura solo por decisión del dueño.
- Tesorería fijada en la cuenta administrada.
- Registro: metadatos leídos del token, doble registro rechazado, dirección sin código rechazada,
  quórum, retiro de atestación, validador no autorizado, atestación duplicada, revocación por el
  dueño y quórum imposible.

## Invariantes que el auditor debe intentar romper

1. **Suministro.** `totalSupply` nunca supera el inicial más la emisión acumulada, y la emisión
   acumulada respeta el tope anual y el halving.
2. **Anti-replay.** Un `reportHash` se cobra una sola vez (`usedReport`).
3. **Anti-replay de recibos.** Un `receiptId` se usa una sola vez (`usedReceipt`).
4. **Firma.** Solo `reportSigner` puede autorizar recompensas; rotar la clave no reabre vales
   viejos.
5. **Uso cerrado.** Con `transfersRestricted = true`, solo la tesorería y el propio contrato
   mueven saldo; el usuario no transfiere libremente.
6. **Quema.** `payDebt` reduce el saldo y el suministro; no deja saldo fantasma.
7. **Registro.** Nadie atesta sin ser validador, nadie atesta dos veces, y la validación exige
   quórum real.
8. **Rescate.** `recoverERC20` no puede sacar el token propio.

## Riesgos conocidos y su mitigación

| Riesgo | Impacto | Mitigación actual | Pendiente |
| --- | --- | --- | --- |
| Clave del oráculo comprometida | Emisión no autorizada hasta el tope anual | Rotación de firmante, tope por cobro y tope anual | Custodia con multisig y HSMs |
| Dueño malicioso o comprometido | Puede abrir transferencias, pausar o cambiar topes | `Ownable2Step`, eventos públicos | Multisig 2-de-3 y timelock |
| Dependencia de OpenZeppelin | Hereda sus bugs | Versión fijada y auditada por terceros | Revisar avisos de seguridad |
| Metadata del compilador | Cambia el bytecode | Settings fijados en `compile.js` | Publicar el commit exacto |
| Token de uso cerrado mal comunicado | Riesgo legal y de reputación | Aviso de riesgo en la app y en los legales | Decisión escrita de uso cerrado |
| Sin auditoría externa | Ninguna institución lo acepta | Autoauditoría y pruebas | Contratar auditoría |

## Qué mirar primero si hay que atacar el contrato

1. `claimMiningReward`: firma, caducidad, replay, unidades fuera de rango y redondeo.
2. `payDebt` y `payStore`: quema, recibos y transferencias a la tesorería.
3. `_update`: la lógica de `transfersRestricted` es el punto donde un error abre el mercado sin
   querer.
4. `recoverERC20`: el guardia `ProtectedToken`.
5. `RecasheaTokenRegistry.attest`: que no se pueda atestar antes del registro ni cambiar el voto.

## Conclusión honesta

El código está probado y es razonablemente conservador, pero **no ha sido auditado por un
tercero**. Cualquier afirmación pública de "token validado" debe apoyarse en las atestaciones
on-chain del registro y en el informe de la auditora, no en este documento.

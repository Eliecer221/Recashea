# Lanzamiento de RCSHEA

## Estado real

| Pieza | Estado |
| --- | --- |
| Token V1 en Polygon | Desplegado y verificado en Polygonscan y Sourcify |
| Registro de validación | Desplegado y verificado, sin atestaciones |
| Contrato V2 (guardias) | **Desplegado** en `0x020FEa…421E`, verificado y validado |
| Documentación legal por país | Publicada, 27 países |
| Páginas de despliegue y validación | Publicadas y probadas |

El token V2 está desplegado y verificado. Lo que queda es decisión, no ejecución: si se abre
comercio o no, y si se anota el V2 en el registro.

## Decisión previa, y es tuya

Desplegar V2 crea **un segundo token con el mismo nombre y el mismo símbolo** que el que ya
existe. El V1 no se puede apagar: su fondo de 1.000.000 sigue en el contrato, y aunque nadie
pueda cobrarlo sin un vale firmado por ti, el contrato existe y el ticker se repite.

Dos caminos:

1. **Quedarse en V1** (recomendado si el token es de uso cerrado). No hay mercado, no hay
   ballenas que bloquear, y las guardias de V2 no se usan nunca. Un solo RCSHEA, una sola
   dirección, cero confusión.
2. **Pasar a V2** (solo si vas a abrir comercio). Entonces V1 queda declarado obsoleto, no se
   firma ningún vale del V1, y V2 es el token oficial desde el primer día. Los guardias y el
   bloqueo de 20 años empiezan a tener sentido porque hay compradores.

Mezclar los dos, usando V1 y V2 a la vez, es lo único que no funciona.

## Estado del lanzamiento (15 de diciembre)

| Comprobación | Resultado |
| --- | --- |
| Contrato desplegado | `0x020FEa78C934620240e1f07C99C09891067C421E` |
| Polygonscan | Pass - Verified |
| Sourcify | exact match (runtime y creación) |
| Suministro y fondo | 1.000.000 en el contrato |
| Halving | 1.825 días |
| Guardias | 200 bps cartera, 50 bps operación, 60 s |
| Bloqueo de venta | 630.720.000 s |
| Comercio | cerrado |
| Comprobaciones en cadena | 21 de 21 |

## Lo que queda, y de quién depende

| Pendiente | Quién firma | Estado |
| --- | --- | --- |
| Anotar el V2 en el registro | Dueño | Botón listo en la consola, sección 5 |
| Agregar validadores y quórum | Dueño | Campos listos en la consola, sección 5 |
| Atestaciones de validadores | Cada validador | Sin validadores todavía |
| Abrir comercio | Dueño | Cerrado a propósito |
| Apuntar el relé al V2 | Quien opera el relé | `CONTRACT_ADDRESS` y `CHAIN_ID=137` |

El registro está vacío: no tiene anotado ni el V1 ni el V2. Anotar el V2 no lo valida; la
validación aparece con dos atestaciones de validadores que no sean tú. Si te agregas a ti mismo y
bajas el quórum a 1, el registro dirá "validado" sin que nadie haya revisado nada, y eso es peor
que no tener registro.

## La consola: `lanzar.html`

Todo el lanzamiento cabe en una página: https://recashea.onrender.com/token/lanzar.html

1. **Comprobación previa.** Verifica wallet, red 137, saldo mínimo de 0,05 POL, que el código
   compilado esté cargado y que el constructor tenga sus 7 argumentos. Lo que no cuadre sale en
   rojo y no hay que seguir.
2. **Parámetros.** Los del perfil de 20 años, a la vista antes de firmar.
3. **Firmar y desplegar.** Una transacción. Si estás en otra red, se niega.
4. **Registro de validación.** Consulta el estado del registro, agrega validadores y anota el
   token con su hash de auditoría. Todo con tu firma.
5. **Validación en cadena.** Tras desplegar, comprueba 20 valores reales del contrato contra lo
   esperado: suministro, fondo, halving, factor, topes, dueño, tesorería, oráculo, transferencias
   restringidas, comercio cerrado, 2 % por cartera, 0,5 % por operación, 60 s entre compras y el
   bloqueo de venta de 630.720.000 segundos.

Probado contra un despliegue real con estos parámetros: 19 de 20 en verde, y el único fallo es el
de "Dueño" cuando no hay wallet conectada, que es lo correcto. Contra el token V1 responde "Ese
contrato no es RecasheaCoinV2: no tiene las guardias".

## Lanzamiento en V2, paso a paso

Valores ya cargados en `deploy.html`:

| Parámetro | Valor | Por qué |
| --- | --- | --- |
| Red | Polygon (137) | Producción |
| Versión | V2 | Guardias activas |
| Suministro inicial | 1.000.000 | Fondo de recompensas completo |
| Halving | 1.825 días | Reparte el 92 % del fondo en 20 años |
| Recompensa por unidad | 0,001 | Sin cambios |
| Tope anual | 100.000 | Sin cambios |
| Tope por cobro | 1.000 | Sin cambios |
| Espera entre cobros | 60 s | Sin cambios |
| Firmante del oráculo | tu wallet | Se puede cambiar después |

Guardias que quedan activas en V2 sin tocar nada:

- 0,5 % por operación (5.000 RCSHEA).
- 2 % por cartera (20.000 RCSHEA).
- 60 s entre compras por dirección.
- Compradores con código rechazados.
- Comercio cerrado hasta `openTrading`.
- **Lo comprado queda bloqueado 20 años para vender.** Solo puede pagar deuda o compras.

1. Abre `deploy.html`, conecta la wallet `0xb8AE…54fc`.
2. Confirma que dice Polygon 137 y V2.
3. Pulsa "Desplegar Recashea Coin" y firma.
4. Verifica el código:

```bash
ADDRESS=0x... ARTIFACT=TokenV2.json CONTRACT=contracts/RecasheaCoinV2.sol:RecasheaCoinV2 \
POLYGON_API_KEY=$Apikeypolygon node scripts/verify-sources.js
```

5. Comprueba los guardias con `scripts/verify.js` (`ARTIFACT=TokenV2.json`).
6. No llames a `openTrading` hasta que exista un comprador real y un par de liquidez.
7. Anota la dirección en `deployment.json` y avísame: verifico, actualizo la página de
   validación y dejo el registro apuntando al token nuevo.

## Lo que no se puede hacer sin tu firma

- Desplegar cualquier contrato.
- Cambiar el tope anual del V1 (`setLimits`).
- Registrar el token y los validadores en el registro.
- Abrir el comercio.
- Firmar atestaciones de instituciones.

Yo puedo leer la cadena, compilar, probar, verificar en Polygonscan y Sourcify, y publicar la
documentación. Firmar, no. Y no debería: una clave privada en manos de un agente es una clave
comprometida, y el dueño del token quedaría sin control real sobre él.

## Si quieres que el despliegue lo haga un agente

Nunca con la clave de la wallet principal. El patrón correcto es una wallet desechable:

1. Crea una wallet nueva solo para desplegar y ponle 1 POL.
2. Regístrala como secreto con el nombre `DEPLOYER_KEY`, no en el chat.
3. Se ejecuta `scripts/deploy.js`, que despliega V2, fija la tesorería en `0xb8AE…54fc` y
   transfiere la propiedad a esa dirección (Ownable2Step).
4. Tú aceptas la propiedad desde MetaMask con `acceptOwnership`. Hasta que lo hagas, el dueño
   sigue siendo la wallet desechable.
5. Vacía y abandona la wallet desechable.

El script se niega a desplegar con menos de 0,05 POL y nunca imprime la clave. Comprobado: sin
clave da "Falta DEPLOYER_KEY" y con saldo cero da "Saldo insuficiente para desplegar".

## Recomendación final

Si el token no se va a vender, quédate en V1 y no despliegues nada más. Las ballenas no pueden
comprar lo que no está a la venta, y el bloqueo de 20 años no protege de nada que no exista.

Si vas a abrir comercio, despliega V2 con el perfil de 20 años y trátalo como el token oficial
desde ese momento.

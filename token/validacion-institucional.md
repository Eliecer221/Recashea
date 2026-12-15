# Cómo atestiguar el token Recashea Coin V2

Esto es para un validador. Si te pidieron firmar una atestación y no sabes qué estás
firmando, lee esto antes de tocar MetaMask.

## Qué se te pide

Que declares públicamente, con tu wallet, que revisaste el contrato del token y que lo
que dice coincide con lo que se te contó. Nada más. No se te pide dinero, ni confianza,
ni exclusividad, y no ganas nada por firmar.

La declaración queda escrita en el registro, con tu dirección y la fecha, y cualquiera
puede leerla para siempre. Si luego cambias de opinión, puedes revocarla.

## Qué revisar

| Qué | Dónde |
| --- | --- |
| Código fuente del token | https://polygonscan.com/address/0x020FEa78C934620240e1f07C99C09891067C421E#code |
| Registro | https://polygonscan.com/address/0x6029ba34f884b1410e002a3555a39ea3283eeee0#code |
| Comprobación automática | https://recashea.onrender.com/token/validacion.html |

Lo mínimo que conviene confirmar con tus propios ojos:

1. El token es `RecasheaCoinV2`, tiene 18 decimales y un suministro de 1.000.000.
2. Todo el suministro está dentro del contrato: no hay cartera externa con tokens sueltos.
3. La wallet dueña es `0xb8AE095350e8B141204b4bD61894be08EFed54fc`.
4. Las guardias existen: máximo por cartera 2 %, máximo por operación 0,5 %, espera entre
   compras 60 s y bloqueo de venta de 20 años para lo comprado desde liquidez.
5. El comercio está cerrado (`tradingStart` en 0).
6. El hash de auditoría anotado en el registro coincide con el que publica la web.

Si algo no te cuadra, no firmes. Atestiguar en contra también es una respuesta válida y
también queda escrita.

## Cómo firmar

1. Abre https://recashea.onrender.com/token/lanzar.html#atestiguar
2. Conecta **tu** wallet en Polygon. La que firma tiene que ser la misma dirección que el
   dueño del registro agregó como validador. Si no lo es, la página te lo dirá y el
   contrato rechazará la firma.
3. Pulsa *Comprobar mi wallet*. Deberías ver `soy validador: sí`.
4. Escribe una nota corta y honesta, por ejemplo `Revisado contra el código publicado el
   15/12/2026`. Esa nota queda en la cadena.
5. Pulsa *Atestiguar a favor* y confirma en MetaMask.

Cuesta alrededor de 0,07 POL de gas. Si prefieres no usar la página, puedes llamar
`attest` directamente en la pestaña *Write Contract* de Polygonscan con los mismos datos:
token, `true`, el hash de auditoría del registro y tu nota.

## Cómo revocar

En la misma sección, *Revocar mi atestación*. El contador baja y el token deja de estar
validado si ya no alcanza el quórum.

## Lo que no es

Dos atestaciones no convierten esto en una inversión ni en un valor regulado. El token no
se vende, no se cambia por dinero y solo sirve para pagar deuda o comprar en tiendas
afiliadas. La atestación dice que el código hace lo que dice, no que el proyecto vaya a
funcionar.

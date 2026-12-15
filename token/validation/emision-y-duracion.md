# Emisión y duración del fondo

## La propuesta

"Si quieres que los 1.000.000 duren 20 años en vez de 10, baja el tope anual a 50.000."

La aritmética es correcta: 1.000.000 ÷ 50.000 = 20. Pero esa cuenta supone que cada año se
reparten los 50.000 completos, y eso no pasa. El halving reduce la recompensa a la mitad cada
365 días, así que después del segundo año el tope deja de ser el freno: el freno es el halving.

## Los números, a 10.000 informes completos por día

| Configuración | Año 1 | Año 5 | Año 10 | Repartido en 20 años |
| --- | --- | --- | --- | --- |
| Halving 1 año · tope 100.000 (lo que hay hoy) | 98.550 | 6.159 | 192 | 197.100 (20 %) |
| Halving 1 año · tope 50.000 | 50.000 | 6.159 | 192 | 148.550 (15 %) |
| Halving 2 años · tope 100.000 | 98.550 | 24.638 | 6.159 | 393.815 (39 %) |
| Halving 4 años · tope 100.000 | 98.550 | 49.275 | 24.638 | 763.762 (76 %) |
| Halving 5 años · tope 100.000 | 98.550 | 98.550 | 49.275 | 923.906 (92 %) |

Bajar el tope a 50.000 **reduce** lo repartido en 20 años de 197.000 a 148.500. No alarga el
fondo: lo frena antes. El único caso donde "20 años" es literal es el teórico, con el tope lleno
cada año, y eso exige multiplicar los informes por dos cada año durante dos décadas.

## La palanca de verdad es el halving

Para que el fondo dure 20 años hay que espaciar el halving, no recortar el tope. Con halving cada
5 años y tope de 100.000 se reparte el 92 % del fondo en 20 años, y en el año 10 la recompensa
por informe todavía es de 0,0135 RCSHEA, la mitad de la inicial.

## Qué se puede hacer en cada contrato

**El token desplegado (V1).** El halving quedó fijado en 365 días y no se puede cambiar. Lo único
ajustable es `maxClaim`, `claimCooldown` y `annualMintCap`, con `setLimits`. Bajar el tope a
50.000 es posible y no rompe nada, pero solo estira el reparto de 197.000 a 148.500 en 20 años.

Para aplicarlo: `deploy.html`, sección 6, o Polygonscan con la wallet del dueño. Datos exactos:

```
contrato   0x8f9f657cc5e8c664b4def161fb1cf2a3c220753c
función    setLimits(uint256 maxClaim, uint256 claimCooldown, uint256 annualMintCap)
valores    1000000000000000000000, 60, 50000000000000000000000
data       0x189ae5f2
           00000000000000000000000000000000000000000000003635c9adc5dea00000
           000000000000000000000000000000000000000000000000000000000000003c
           000000000000000000000000000000000000000000000a968163f0a57b400000
gas        ~39.000 (unos 0,002 POL)
```

**El contrato V2, que todavía no está desplegado.** Ahí sí se puede elegir: el halving es un
parámetro del constructor. Para 20 años de emisión real, despliega V2 con halving de 1.825 días
(5 años) y tope de 100.000. El botón "Perfil 20 años" de `deploy.html` carga esos valores.

Lo que no se puede es cambiar el halving del V1 después. Es inmutable, y quien prometa lo
contrario está vendiendo humo.

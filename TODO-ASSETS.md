# Assets provisionales

El paquete **Modern Interiors (versión gratuita)** ya está en `public/assets/third_party/modern_interiors_free/`
(ver `CREDITS.md`). De él salen los pisos, los zócalos y varios muebles, recoloreados según `art/interiors.json`.
La versión gratuita trae cerca del 1 % del paquete completo, así que todavía hay piezas propias o dibujadas por
código. Con la versión completa se podrían reemplazar:

| Placeholder | Tamaño | Dónde se usa | Reemplazo posible |
|---|---|---|---|
| Papel tapiz con motivos (código, `backdrops.ts`) | franja superior de la pared | Todos los cuartos | Paredes con papel tapiz del paquete completo |
| `mostrador` | 96x40 | Recepción | Mostrador de recepción |
| `piano` | 64x48 | Recepción | Piano (no viene en la versión gratuita) |
| `vitrina` | 32x48 | Recepción | Vitrina con vidrio |
| `ventana`, `cuadro`, `puerta`, `reloj`, `pc`, `lampara`, `planta` | varios, múltiplos de 16 | Recepción | Equivalentes del paquete; se dejaron los propios porque son pistas del caso |
| `cama` | 48x32 | Guarida | Cama del paquete completo |
| Mesa de pociones y probeta (código, `LabScene`, `PotionScene`) | mesa 208x30, probeta 74x240 | Laboratorio | Mesa de laboratorio y probeta del paquete completo |
| Puerta con tres luces (código) | 80x110 | Laboratorio | Puerta del paquete con luces propias encima |
| Corcho y tarjetas (código, `BoardScene`) | pantalla completa | Tablero | Tablero de corcho del paquete completo |

Los personajes, retratos, íconos de inventario, portales, cristales y objetos de pista son arte original del
proyecto y no se reemplazan.

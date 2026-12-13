# Assets provisionales

El paquete de escenarios no está todavía en `public/assets/third_party/`. Mientras llega, la escenografía usa
placeholders en la misma grilla de 16 px. Cuando llegue el paquete: leer la licencia, confirmar que permite un
juego web, registrarlo en `CREDITS.md` y reemplazar cada entrada de esta lista.

| Placeholder | Tamaño | Dónde se usa | Reemplazo esperado |
|---|---|---|---|
| Paredes, piso, zócalo y molduras de la recepción | tiles de 16 px dibujados por código (`src/scenes/art/backdrops.ts`) | Recepción, guarida, mapa | Tiles de pared, piso y molduras de Modern Interiors recoloreados a rosa |
| `mostrador` | 96x40 | Recepción | Mostrador de recepción |
| `piano` | 64x48 | Recepción | Piano vertical |
| `vitrina`, `pedestal` | 32x48, 16x32 | Recepción | Vitrina con vidrio y pedestal |
| `sofa`, `alfombra`, `planta`, `lampara`, `ventana`, `cuadro`, `puerta`, `reloj`, `pc` | varios, múltiplos de 16 | Recepción | Muebles y decoración equivalentes |
| `cama`, `peluche`, `lampara_luna`, `poster` | 48x32, 16x16, 16x32, 32x32 | Guarida | Muebles del paquete, colocables en grilla |

Los personajes, retratos, íconos de inventario, portales y cristales son arte original del proyecto y no se reemplazan.

# Créditos

## Arte

- Personajes, retratos y objetos provisionales: originales del proyecto, generados desde `art/` con `scripts/build-sprites.ts`.
- Fuente pixel 6x11 (mayúsculas, minúsculas, tildes, ñ, ¡ ¿): original del proyecto, en `art/font.json`.
- Papel tapiz de los cuartos y cielo nocturno: dibujados por código en `src/scenes/art/backdrops.ts`.
- Escenarios: **Modern Interiors (versión gratuita v2.2)** de LimeZu — https://limezu.itch.io/moderninteriors
  - Archivos originales en `public/assets/third_party/modern_interiors_free/` (con su `LICENSE.txt`).
  - Licencia de la versión gratuita: se puede usar y editar en proyectos **no comerciales**; no se puede usar en
    proyectos comerciales ni revender los sprites editados. Detective Pulguita es un juego familiar gratuito.
    Si algún día se vendiera o monetizara, hay que comprar la versión completa y revisar su licencia.
  - Se usan recortes recoloreados (pisos, zócalos y muebles) generados por `scripts/build-interiors.ts` según
    `art/interiors.json`.

## Audio

- Efectos de sonido y música: sintetizados en tiempo real con Web Audio (estilo sfxr), originales del proyecto.

## Código

- Phaser 3 (MIT), Vite (MIT), TypeScript (Apache-2.0), pngjs (MIT).

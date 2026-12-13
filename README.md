# Detective Pulguita

Juego web de misterio, escape room y puzzles detectivescos en pixel art. Phaser 3, TypeScript y Vite.

## Requisitos

- Node.js 20 o superior y npm.

## Correr en desarrollo

```bash
npm install
npm run sprites   # genera los PNG de personajes, retratos y objetos desde art/
npm run dev       # abre http://localhost:5173
```

Para probar en el celular dentro de la misma red: `npm run dev -- --host` y abre la IP que muestra Vite.
El micrófono (fase 2) solo funciona con HTTPS.

## Comprobaciones

```bash
npm test          # Vitest: lógica pura (generadores, cifrados, guardado, diálogos)
npm run lint      # ESLint
npm run typecheck # TypeScript
```

## Compilar

```bash
npm run build
```

Genera la carpeta `dist/` con un sitio estático (HTML, JS y assets). Usa rutas relativas (`base: './'`),
así que funciona en cualquier subcarpeta. `npm run preview` sirve `dist/` en local para revisarlo.

## Desplegar en Hostinger

1. Ejecuta `npm run build`.
2. En hPanel abre **Archivos > Administrador de archivos** (o conéctate por FTP).
3. Crea la carpeta `public_html/pulguita/`.
4. Sube **el contenido** de `dist/` (no la carpeta en sí) a `public_html/pulguita/`.
5. Abre `https://tu-dominio/pulguita/`.

No hace falta Node.js en el servidor. Si actualizas, borra los archivos viejos de `assets/` antes de subir los
nuevos (los nombres llevan hash).

## Estructura

```
art/sprites/      personajes del mundo como matrices de paleta (JSON)
art/portraits/    retratos 96x96 como capas de formas (JSON)
art/props/        objetos y escenografía provisional (JSON)
scripts/          build-sprites.ts: JSON -> atlas PNG en public/assets/gen/
src/scenes/       escenas de Phaser
src/systems/      diálogo, inventario, guardado, matemáticas, pistas, audio, rutas
src/ui/           componentes de interfaz
src/minigames/    rueda César y linterna
src/data/         textos (strings.es.json), diálogos e ítems
tests/            pruebas de Vitest
```

Créditos y licencias: `CREDITS.md`. Assets provisionales pendientes del paquete: `TODO-ASSETS.md`.

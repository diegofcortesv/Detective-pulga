# Detective Pulguita

Juego web de misterio, escape room y puzzles detectivescos en pixel art. Phaser 3, TypeScript y Vite.

## Qué incluye el Hito 1

1. **Mapa** con tres portales: el Hotel del Unicornio Rosa abierto y dos cerrados. Botón a la guarida y ajustes
   (sonido, sustos suaves o normales, borrar progreso).
2. **Recepción del hotel**: se toca el piso para caminar y los objetos para investigarlos. Seis objetos dan pistas
   o cristales. Lumi da pistas en tres niveles (15, 30 y 45 s sin avanzar, o al tocarla).
3. **Testigos**: Bruno, Nora y Teo. Con los tres escuchados aparece "¡Mentiste!" y se presenta una pista del
   inventario. La prueba correcta contra Bruno es el reloj detenido.
4. **Terminal**: rueda César con dos mensajes. La clave sale del post-it (24 ÷ 8) y de una división adaptada al
   nivel. Tras dos intentos aparece una ayuda visual por grupos.
5. **La noche**: linterna en el pasillo de 12:00 a 6:00. Puntadas se congela con la luz; las pilas se ganan con
   multiplicaciones ("3 cajas × 4 pilas").
6. **Guarida**: se compran con cristales un peluche, una lámpara luna y un póster, y se ubican arrastrando.
7. Todo el progreso se guarda en el navegador (`localStorage`, esquema versionado con migraciones).

Para empezar de cero: Mapa > Ajustes > Borrar progreso (tocar dos veces).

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
src/scenes/       escenas de Phaser (precarga, título, mapa, recepción, terminal César, linterna, guarida)
src/scenes/art/   fondos provisionales dibujados por código
src/systems/      diálogo, guardado, matemáticas, pistas, cifrado, reglas de la noche, audio, rutas
src/ui/           componentes de interfaz
src/data/         textos (strings.es.json), diálogos e ítems
tests/            pruebas de Vitest
```

Créditos y licencias: `CREDITS.md`. Assets provisionales pendientes del paquete: `TODO-ASSETS.md`.

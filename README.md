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

## Qué agrega el Hito 2

El orden del caso queda: recepción, testigos, terminal, **laboratorio**, noche y **tablero**.

1. **Paquete Modern Interiors (gratuito)** en recepción, pasillo, laboratorio y guarida: pisos, zócalos y muebles
   recoloreados al estilo rosa y lila. La guarida tiene ahora diez objetos para comprar.
2. **Laboratorio secreto** bajo el piano, al que se entra tras la terminal. Tiene una puerta con tres luces.
3. **Puntería**: sombras con números tapan la mesa de pociones. Lumi lanza destellos a la sombra que se toque. Son
   tres oleadas (múltiplos, tres productos seguidos y múltiplos más difíciles) con combo, multiplicador hasta x4 y
   sacudida de pantalla. Un fallo solo reinicia el combo; tras dos fallos aparece la cuenta de k en k.
4. **Pociones**: tazas de 1/2, 1/4 y 1/8 que se arrastran a una probeta graduada hasta la marca. Arriba se ve la
   suma. Si se pasa de la probeta llena, burbujea y explota en chispas rosadas. Tras dos intentos aparecen los
   octavos escritos y una barra de fracción. Cada poción enciende una luz de la puerta; con las tres se abre y
   aparece el botón azul.
5. **Tablero de detective**: cuatro preguntas alrededor de la foto de Puntadas. Las tarjetas de pistas se
   arrastran a su pregunta y se unen con hilo rojo. Después se cuenta la teoría en voz alta: con HTTPS (o en
   localhost) hay botones para grabar y escuchar; sin HTTPS esos botones no aparecen y se termina igual. La
   grabación queda solo en la memoria del navegador y se borra al salir. Al final se recibe el fragmento 1 de 3.
6. **Insignias**: once insignias de detective y hacker en el mapa. Se calculan desde el progreso guardado, y el
   mapa avisa cuando hay una nueva.

La dificultad de fracciones y de reglas numéricas se adapta igual que la de multiplicación y división.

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
El micrófono del tablero solo funciona con HTTPS o en `localhost`; por IP de la red local el botón de grabar no
aparece.

## Comprobaciones

```bash
npm test          # Vitest: lógica pura (generadores, fracciones, reglas, tablero, insignias, guardado...)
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

## Jugar en el celular

- El lienzo se dibuja a 2x o 3x la resolución de diseño (640x360) según la pantalla, y la cámara de cada escena se acerca en la misma proporción (`src/render.ts`). Las escenas siguen usando coordenadas de 640x360.
- En Android, el primer toque pone el juego en pantalla completa y lo deja en horizontal (`src/fullscreen.ts`).
- En iPhone el navegador no permite pantalla completa para páginas. Para quitar las barras: en Safari, Compartir > Agregar a pantalla de inicio, y abrir el juego desde ese ícono.
- En pantallas más alargadas que 16:9 quedan franjas a los lados: el juego conserva su proporción para que nada se recorte.

## Estructura

```
art/sprites/      personajes del mundo como matrices de paleta (JSON)
art/portraits/    retratos 96x96 como capas de formas (JSON)
art/props/        objetos y escenografía provisional (JSON)
scripts/          build-sprites.ts y build-interiors.ts: JSON y paquete -> atlas PNG en public/assets/gen/
art/interiors.json recortes y recoloreado del paquete Modern Interiors
src/scenes/       escenas de Phaser (mapa, recepción, terminal, laboratorio, puntería, pociones, linterna,
                  tablero, insignias, guarida)
src/scenes/art/   fondos provisionales dibujados por código
src/systems/      diálogo, guardado, matemáticas (fracciones, reglas), pistas, cifrado, noche, tablero,
                  insignias, audio, rutas
src/ui/           componentes de interfaz
src/data/         textos (strings.es.json), diálogos e ítems
tests/            pruebas de Vitest
```

Créditos y licencias: `CREDITS.md`. Assets provisionales pendientes del paquete: `TODO-ASSETS.md`.

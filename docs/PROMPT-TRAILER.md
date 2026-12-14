# Prompt: trailer y minitutorial de Detective Pulguita

Copia el bloque de abajo como mensaje para el agente.

---

Vas a producir dos videos verticales cortos de **Detective Pulguita**, el juego de este repositorio: un **trailer** y un **minitutorial**. Son para redes (formato Shorts/Reels/TikTok).

## Antes de empezar

1. Lee `CLAUDE.md`, `docs/PENDIENTES.md` y `README.md`. Ahí están la historia, el elenco, las mecánicas y las restricciones del proyecto.
2. Mira estos videos de referencia. Son la inspiración de ritmo y formato:
   - https://www.youtube.com/shorts/7r8zN6gbjdQ
   - https://www.youtube.com/shorts/wJbMFATzvto
   - https://www.youtube.com/shorts/zeWrsHEdD3k
   - https://www.youtube.com/shorts/6jJm06RoqR4
   - https://www.youtube.com/shorts/Y34ecItGAWY
   - https://www.youtube.com/shorts/0ty57g4uJHs
   - https://www.youtube.com/shorts/ea8NfgN689U
   - https://www.youtube.com/shorts/Y3X11zOdrSw
   - https://www.youtube.com/shorts/pjqh10OjMo4

   Anota para cada uno, en una tabla corta, estas características:
   - duración;
   - qué pasa en los primeros 2 segundos (el gancho);
   - cuántos cortes por segundo tiene;
   - cómo usa el texto en pantalla (tamaño, posición, cuántas palabras);
   - si hay voz, música o efectos;
   - cómo cierra (llamado a la acción, logo).

   Con eso, resume en 5 o 6 puntos el patrón común.
   - Si no puedes abrir YouTube desde tu entorno, no inventes lo que muestran: dilo y pídele a Diego que describa los videos o que los suba como archivos.
   - Los videos son solo inspiración. No copies sus imágenes, textos, música ni marcas.
3. Presenta a Diego un **guion gráfico** de cada video y **espera su aprobación** antes de grabar o renderizar nada. El guion lleva una tabla con columnas tiempo, escena del juego, acción, texto en pantalla y sonido.

## Video 1: trailer (20 a 30 s)

Objetivo: que una niña de 9 a 12 años quiera jugarlo. El tono es misterio con susto suave y estilo, tipo "Scooby-Doo con estilo".

Estructura sugerida, que debes ajustar al patrón de las referencias:
1. **Gancho (0 a 2 s):** la vitrina vacía o Puntadas apareciendo de reojo, con un texto corto como "¿Quién se robó el cuerno?".
2. **Planteamiento (2 a 6 s):** Pulguita y Lumi llegan al Hotel del Unicornio Rosa.
3. **Montaje rápido (6 a 22 s):** cortes de 1 a 2 s.
   - Tocar objetos con partículas.
   - Un testigo que miente y el rótulo "¡Te pillé!".
   - La rueda César girando.
   - Pociones que burbujean.
   - Puntería con combo.
   - La noche con la linterna y Puntadas congelándose.
4. **Clímax (22 a 26 s):** un susto suave de Puntadas o el tablero con hilo rojo.
5. **Cierre (26 a 30 s):** logo o título "Detective Pulguita", el fragmento 1 de 3 brillando y el texto "Juega gratis en el navegador".

## Video 2: minitutorial (30 a 45 s)

Objetivo: que la jugadora entienda cómo jugar sin leer instrucciones. Un paso por plano, con texto grande de 3 a 6 palabras y un indicador de dedo o círculo donde se toca.

Pasos:
1. Toca el piso para caminar.
2. Toca objetos que brillan para encontrar pistas.
3. Habla con los testigos y toca para avanzar.
4. Abre la bolsa de pistas y presenta la evidencia.
5. Si te atascas, toca a Lumi.
6. Gira la rueda para descifrar.
7. Gana cristales y decora tu guarida.

## Formato de salida

- MP4 H.264, **1080x1920, 30 o 60 fps**, audio AAC.
- El juego es horizontal (640x360). En vertical:
  - Ocupa la zona central, escalado a 1080 de ancho, y en algunos planos amplía al detalle (cara, rueda, linterna).
  - Arriba y abajo van el texto y un fondo de la paleta del juego (rosas, lilas, dorados, morado oscuro `#1b1030`). No lo dejes en negro.
- Escala siempre por múltiplos enteros y sin suavizado, para que el pixel art se vea nítido.
- **Zona segura:** nada importante en los 250 px de abajo ni en los 150 px de arriba, porque ahí van los botones de la app.
- **Texto:**
  - En español de Colombia.
  - Corto, en tipografía pixel. Puede ser la fuente del juego, `public/assets/gen/font.png`, escalada a un múltiplo entero.
  - Cada video lleva además un archivo `.srt` de subtítulos.
- Entregables en `media/`, una carpeta que no entra al build:
  - `trailer.mp4`
  - `tutorial.mp4`
  - Sus `.srt`.
  - Un `poster.png` de 1080x1920 para la miniatura.
  - Un `README.md` con cómo se regeneran.

## Cómo grabar el juego

- Corre `npm run dev` y graba con Playwright, que ya está instalado:
  - Viewport 1280x720 o mayor, `deviceScaleFactor` 2.
  - `recordVideo`, o capturas por cuadro si necesitas fluidez exacta.
- Hay ganchos para preparar cada plano sin jugar todo:
  - `window.__pulguita` es el juego de Phaser. Saltas a una escena con `game.scene.start('Reception' | 'Cesar' | 'Lab' | 'Potion' | 'Aim' | 'Flashlight' | 'Board' | 'Den' | 'Map')`.
  - Las banderas y el inventario salen del guardado en `localStorage` (clave `pulguita:save`, esquema v2). Ver `src/systems/save.ts`.
  - Los diálogos se lanzan con `scene.runDialogue(archivo, nodo, punto)` en la recepción. **No uses `await` dentro de `page.evaluate`**: se queda esperando hasta que termine el diálogo.
- Mueve el puntero o el toque con trayectorias suaves para que se vea como juego real, no saltos.
- Monta con `ffmpeg`: recortes, escalado con `flags=neighbor`, texto, transiciones cortas (corte seco, flash rosa o zoom rápido) y una leve sacudida en los golpes.
- Escribe los scripts de grabación y montaje en `scripts/media/` para que todo sea reproducible.

## Sonido

- Usa los efectos del propio juego (`src/systems/audio.ts`, sonidos generados) grabándolos o recreándolos con el mismo método.
- Música:
  - Solo chiptune con licencia **CC0**, o generada por ti.
  - No descargues ni compres nada. Si hace falta un archivo, pídeselo a Diego.
  - Registra cualquier audio en `CREDITS.md`.
- Ritmo: los cortes del trailer van al pulso de la música.

## Restricciones obligatorias

- Nada de personajes, rasgos, nombres ni logos de Chucky, Kimetsu no Yaiba o John Wick (ver `CLAUDE.md`). Puntadas es original.
- No uses las capturas de `/reference/` ni nada de los videos de referencia.
- Los fondos usan Modern Interiors gratuito, con **licencia no comercial**. Los videos no pueden llevar publicidad ni promocionar algo pagado. Si Diego quiere monetizar, primero hay que comprar la versión completa.
- No publiques los videos en ninguna plataforma. Entrégaselos a Diego.
- Sin sangre ni violencia. El susto es corto y gracioso.

## Al terminar

Informa:
- la duración final de cada video;
- qué planos usaste;
- qué no pudiste lograr y por qué;
- la ruta de los archivos.

Haz commit en la rama de trabajo con mensajes descriptivos y no abras un pull request.

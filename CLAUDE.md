# Detective Pulguita — brief del proyecto

Juego web de misterio, escape room y puzzles detectivescos en pixel art. La jugadora es una niña de 11 años. El juego enseña matemáticas, lectura y narración sin que se sienta como una tarea: la matemática tiene que ser parte de la mecánica, no un examen con decoración.

Se juega en el navegador, en celular y en computador, y se aloja en Hostinger como sitio estático.

## Lo que NO queremos (feedback del primer prototipo)

Existe un prototipo en un solo HTML (`/reference/prototipo-v0.html`). Sirve solo por su historia. Lo rechazamos por:

- Demasiada lectura: párrafos y preguntas de opción múltiple.
- Pocas animaciones.
- Pixel art pobre: sprites de 12x12 sobre fondos planos.
- Se sentía como una aventura de texto con botones.

Lo que buscamos: un juego moderno, con exploración táctil, pistas que salen del diálogo o de tocar objetos en pantalla, escenas muy detalladas, mucho "juice" (animación, partículas, sonido) y minijuegos de acción.

## Stack

- Phaser 3 (última versión estable), TypeScript, Vite.
- `pixelArt: true`, resolución base 640x360, `Scale.FIT` y `autoCenter`. Orientación horizontal; en vertical se muestra una pantalla de "gira tu teléfono" animada.
- Vitest para la lógica pura: generadores de problemas, cifrados, guardado.
- `vite.config` con `base: './'` para que el build funcione en cualquier subcarpeta.
- Build: `npm run build` genera `dist/` estático, que se sube a `public_html/pulguita/`. La v1 no necesita Node.js en el servidor.
- Fase 2 (no ahora): backend Node.js en Hostinger para guardar el progreso en la nube y las grabaciones de voz.

## Arte (camino mixto)

### Escenarios: paquete de assets con licencia

- Primera opción: "Modern Interiors" de LimeZu (itch.io), por el estilo top-down acogedor y detallado. Alternativa: assets CC0 de Kenney.
- No puedes descargar ni comprar el paquete. Pídele a Diego que lo consiga y lo ponga en `public/assets/third_party/<pack>/`. Antes de usarlo, lee su licencia y confirma que permite un juego web. Registra todo en `CREDITS.md`.
- Mientras llega, trabaja con placeholders en la misma grilla de tiles que el paquete (verifica el tamaño de tile, probablemente 16 px) para no rehacer el layout.
- Paleta del hotel: rosas, lilas y dorados, con sombras moradas oscuras. La recolorización de tiles que permita la licencia vale para lograr el tono rosa.

### Personajes: originales, diseñados por ti

Los personajes se definen como datos y un script los genera:

- Cada sprite es una matriz de índices de paleta en `art/sprites/*.json`.
- `scripts/build-sprites.ts` (con `pngjs` o similar) genera spritesheets PNG en `public/assets/sprites/`.
- Esto hace que el arte sea reproducible, versionable y editable.

Requisitos:

- Sprites en el mundo a la escala del paquete (por ejemplo 16x32), con animaciones: idle (respira y parpadea), caminar en 4 direcciones, interactuar, sorpresa y celebración.
- Retratos de diálogo grandes y muy detallados (96x96) con expresiones: neutral, feliz, pensativa, asustada y sospechosa. Cada uno con parpadeo y 2 o 3 frames de boca para hablar.
- Sombreado con al menos 3 tonos por material, outline selectivo y highlights. El nivel de detalle de referencia está en `/reference/` (capturas de Diego, solo para inspiración de estilo; no copiar ni incluir en el build).

### Elenco

- **Pulguita (protagonista):** detective y hacker. Cabello largo oscuro con un moño rosa grande, hoodie lila enorme con un parche de unicornio, audífonos al cuello, tenis rosa y una tablet de hacker que usa como herramienta.
- **Lumi:** unicornio pequeño y parlanchín, compañero y sistema de pistas. Cuando ella se atasca, el cuerno de Lumi brilla y apunta hacia lo relevante. Las pistas son progresivas: primero un brillo sutil, luego un comentario y luego una pista directa.
- **Puntadas:** muñeca de trapo original, traviesa y un poco espeluznante. Ojos de botón de distinto color, boca cosida en zigzag, pelo de lana morado despeinado y vestido de parches. Aparece de reojo, cambia de lugar cuando no la miras y se ríe. Su motivo se revela al final y no es malvada.
- **Testigos del hotel:** Chef Bruno, Pianista Nora y Jardinero Teo, cada uno con personalidad y tic de animación propios.

### Restricción de propiedad intelectual (obligatoria)

A Pulguita le gustan Chucky, Kimetsu no Yaiba (Nezuko), John Wick, los unicornios y el rosa. No uses ni imites esos personajes, ni sus rasgos distintivos, nombres o logos:

- Nada de kimono a cuadros, bozal de bambú ni puntas de pelo naranja.
- Nada de overol con pelo rojo ni cuchillo en la muñeca.
- Nada de traje negro con perro.

Toma solo la energía: misterio con susto suave, heroína valiente y acción con estilo. Todo debe ser original.

## Historia del Mundo 1: El Hotel del Unicornio Rosa

1. **Planteamiento:** el cuerno de unicornio que mantiene rosa el hotel desaparece de la vitrina durante un apagón de 10 minutos. Pulguita llega como detective con Lumi.
2. **Recepción:** se explora tocando. La vitrina está abierta y tiene un hilo morado; hay un reloj detenido en la hora del apagón y un piano que suena solo.
3. **Interrogatorio:** se habla con los 3 testigos. Uno miente: dice que leyó con la lámpara encendida durante el apagón. Ella lo descubre cruzando lo que dicen con lo que vio en la escena; acusa presentando la pista correcta del inventario, al estilo Ace Attorney simplificado.
4. **Terminal hacker:** la computadora de recepción tiene un mensaje de Puntadas cifrado con César.
5. **Laboratorio secreto** (debajo del piano): pociones para abrir puertas.
6. **La noche:** supervivencia contra Puntadas con la linterna.
7. **Cierre:** tablero de detective para contar su teoría, recompensa y fragmento 1 de 3 del gran misterio que une los tres mundos.

Mundos 2 (Academia de Guardianas) y 3 (Agencia Medianoche): solo portales bloqueados en el mapa por ahora.

## Mecánicas

### Exploración (núcleo)

- Escena con cámara que hace paneo. Los objetos interactivos tienen un brillo sutil intermitente, y al tocarlos rebotan, se abren o sueltan partículas.
- La pista aparece en una burbuja corta de Pulguita o Lumi, o como objeto que vuela al inventario.
- La protagonista camina hasta el objeto tocado (pathfinding simple en grilla).

### Diálogo

- Burbuja con retrato animado, efecto máquina de escribir, "voz" de bips con tono distinto por personaje, y tocar para acelerar o avanzar.
- Máximo unas 12 palabras por burbuja y 2 líneas. Si hay más, se parte en varias burbujas.
- La lectura se practica en conversaciones cortas y frecuentes, nunca en bloques.
- Opciones de respuesta como fichas grandes con ícono.
- Diálogos en datos (`src/data/dialogue/*.json` o yaml), con condiciones según las banderas del juego.

### Inventario

Barra inferior desplegable. Los objetos se pueden inspeccionar (zoom con rotación), usar en el escenario o presentarse como evidencia.

### Minijuegos (matemática integrada en la mecánica)

1. **Linterna en la noche:**
   - Oscuridad total y un cono de luz que sigue el dedo (RenderTexture con borrado, o un pipeline de luces).
   - Puntadas avanza desde las sombras y se congela si la alumbras. La batería se agota.
   - Las pilas aparecen en cajas con operaciones rápidas: "3 cajas × 4 pilas", y elige el total correcto antes de que se agote el tiempo.
   - Se sobrevive de 12:00 a 6:00. Hay ojos en la oscuridad, pasos y luces que parpadean.
   - Perder es un susto (la muñeca aparece cerca con un sonido), sin violencia; se reintenta al instante.
2. **Rueda César:**
   - Rueda de cifrado doble que se gira arrastrando, con clic sonoro por letra.
   - La clave sale de una operación que se ve en el escenario (por ejemplo, un post-it con "24 ÷ 8").
   - El texto se descifra letra por letra en pantalla con animación de terminal.
   - Niveles posteriores: Atbash, sustitución por símbolos y código binario simple.
3. **Puntería:** mira con el dedo y "destellos" contra sombras que llevan números; solo vale la sombra cuyo número cumple la regla ("múltiplos de 6", "el resultado de 7×8"). Tiene combos, multiplicador y sacudida de pantalla.
4. **Pociones:** se inclina el frasco para verter (físicas simples o simulación de nivel) en probetas graduadas en fracciones, para llegar a 3/4 usando tazas de 1/2, 1/4 y 1/8. Si se derrama, burbujea y explota en partículas rosa.
5. **Tablero de detective (cierre de caso):**
   - Arrastra tarjetas de pistas a un corcho y las une con hilo rojo para armar su teoría.
   - Luego cuenta la historia en voz alta con un botón de grabar (MediaRecorder, requiere HTTPS) y la escucha. La escritura es opcional.
   - Esto practica narración, que le encanta, sin escribir mucho.

### Matemáticas adaptativas

- `src/systems/math/`: generadores por tema (multiplicación, división, fracciones, patrones, lógica).
- Registra aciertos y tiempo por tema. Si acierta rápido sube la dificultad; si falla dos veces baja y Lumi ofrece una pista visual (agrupar objetos, barras de fracción).
- Nunca mostrar "incorrecto" en rojo con castigo. El fallo es divertido o leve, como en los juegos.

### Recompensas (estilo juegos de colección)

- Cristales rosa por cada logro, con animación de lluvia de cristales y contador que sube.
- La guarida es un cuarto decorable con el paquete de interiores: muebles, peluches, luces y mascotas, colocables en grilla. También accesorios para Pulguita.
- Logros e insignias de detective y hacker.
- Cofre diario opcional.

### Sustos y ajustes

Interruptor de intensidad del susto (suave o normal) y otro de sonido. Nada de sangre ni gore. El tono es "Scooby-Doo con estilo".

## Requisitos técnicos

- **Toque primero:** objetivos táctiles de 44 px o más en pantalla, nada que dependa de hover, gestos simples. También funciona con mouse.
- **Rendimiento:** 60 fps en un Android de gama media. Atlas de texturas. Carga inicial de 8 MB o menos, cargando por mundo.
- **Guardado:** localStorage con esquema versionado y migraciones, envuelto en try/catch.
- **Audio:** SFX generados (estilo sfxr) o con licencia CC0, y música chiptune CC0. Todo acreditado en `CREDITS.md`. El audio se desbloquea con el primer toque.
- **Idioma:** español de Colombia en todo el texto del juego. Los textos van centralizados en `src/data/strings.es.json`.
- **Estructura sugerida:** `src/scenes/`, `src/systems/` (dialogue, inventory, save, math, hints, audio), `src/ui/`, `src/minigames/`, `src/data/`, `art/`, `scripts/`, `public/assets/`.

## Hito 1: vertical slice para prueba con la jugadora

1. Repo inicializado con Vite, Phaser y TypeScript, ESLint, Vitest y un README con correr, compilar y desplegar en Hostinger.
2. Pipeline de sprites (JSON a PNG) con Pulguita, Lumi y Puntadas animados, y retratos con expresiones.
3. Mapa con 3 portales (2 bloqueados).
4. Recepción del hotel explorable: 6 a 8 objetos interactivos, Lumi como sistema de pistas e inventario.
5. Diálogo con los 3 testigos y acusación presentando evidencia.
6. Minijuego de la rueda César.
7. Minijuego de la linterna.
8. Cristales y una guarida mínima con 3 objetos decorativos.
9. Guardado de progreso.

Al terminar el hito, detente para que Diego lo pruebe con ella antes de seguir con pociones, puntería y el tablero.

## Cómo trabajar

- Antes de escribir código, presenta un plan corto y espera aprobación.
- Commits pequeños y descriptivos. Rama por feature si el cambio es grande.
- Tests para la lógica pura: generadores, cifrados, guardado y condiciones de diálogo.
- Prueba cada escena en viewport de celular horizontal (por ejemplo 844x390) y de escritorio.
- Si falta un asset del paquete, usa un placeholder del mismo tamaño y anótalo en `TODO-ASSETS.md`.
- Opcional, más adelante: GitHub Actions que compile y despliegue por FTP a Hostinger usando secrets del repo.

# Pendientes de Detective Pulguita

Estado al 14 de diciembre de 2026. Rama de trabajo: `ccr-76d27b39-6gg0uh`. El brief completo está en `CLAUDE.md`.

## Estado actual

- **Hito 1 y Hito 2 terminados:** mapa, recepción, testigos y acusación, rueda César, laboratorio
  (puntería y pociones), noche con linterna, tablero de detective con fragmento 1 de 3, cristales,
  guarida, insignias y guardado.
- **Publicado y funcionando** en dp.deepchoices.com (Hostinger, sitio estático), probado en PC y teléfono.
- **Comprobaciones:** 67 pruebas de Vitest, TypeScript y ESLint limpios, build de unos 1,9 MB.

## Decisiones técnicas que conviene recordar

- **CDN de Hostinger apagada** para dp.deepchoices.com. Reescalaba los PNG y rompía los recortes de los
  sprites. No volver a activarla. Si alguna vez se activa, `PreloadScene` restaura el tamaño de las
  imágenes con `sizes.json`, pero se verán borrosas.
- **Resolución:** el lienzo se dibuja a 2x o 3x de 640x360 y cada cámara se acerca en la misma
  proporción (`src/render.ts`). La cámara tiene el origen en (0,0). Recepción usa un seguimiento de
  cámara propio, no `startFollow`. Los toques sobre el mundo usan `pointer.worldX/worldY`, no `x/y`.
- **Pipeline gráfico:** `autoMobilePipeline: false` en `src/main.ts`. Para diagnosticar en un teléfono
  están `?gl=mobile` y `?gl=single`.
- **Interfaz fija a la pantalla:** usar `pinToScreen()` (`src/ui/pin.ts`), no
  `Container.setScrollFactor(0, 0, true)`, que en Phaser se salta algunos hijos.
- **Publicar:** `npm run build`, borrar `assets/` en el servidor y subir el contenido de `dist/`. Cada
  build pide los atlas con `?v=<build>` para no mezclarlos con versiones viejas en caché.
- **Licencia:** la de Modern Interiors gratuita es solo para uso no comercial. El build no publica las
  hojas originales del paquete, solo los recortes generados.

## Pendientes

### 1. Prueba con la jugadora
- [ ] Recoger observaciones de Diego tras jugar con ella: dificultad, lectura, sustos y controles.
      Incorporarlas antes de agregar contenido nuevo.
- [ ] Confirmar que Puntadas, con el pelo rojizo, no le recuerda a Chucky.
- [ ] Revisar si la pausa de 0,3 s antes de aceptar toques en las opciones de respuesta se siente lenta.

### 2. Celular
- [ ] Decidir si se ensanchan las escenas para pantallas más alargadas que 16:9. Hoy quedan franjas a
      los lados. Implica revisar el diseño de cada escena, que está pensado para 640 de ancho.
- [ ] Medir la fluidez en un Android de gama media (meta del brief: 60 fps). Si va lento, bajar el
      tope de `RENDER_SCALE` de 3 a 2.
- [ ] Probar en un iPhone instalado en la pantalla de inicio (sin barras, en horizontal).
- [ ] Probar la grabación del tablero (MediaRecorder) en el teléfono con HTTPS.

### 3. Guardado (pregunta sin responder)
- [ ] Decidir entre:
  - **a)** `navigator.storage.persist()` y un código de respaldo en Ajustes (copiar y cargar). Es
    la opción recomendada.
  - **b)** Un servidor con PHP y MySQL en Hostinger, con cuentas.
- Hoy el progreso vive en el `localStorage` de cada navegador. Safari en iPhone borra los datos de un
  sitio tras 7 días sin visitarlo.

### 4. Funciones del brief que faltan
- [ ] **Rueda César:** niveles posteriores con Atbash, sustitución por símbolos y binario simple.
- [ ] **Inventario:** "usar en el escenario". Hoy se puede inspeccionar y presentar como evidencia;
      verificar si falta usar un objeto sobre algo del cuarto.
- [ ] **Guarida:** más muebles, peluches, luces y mascotas, colocación en grilla y accesorios para
      Pulguita.
- [ ] **Cofre diario** opcional.
- [ ] **Matemáticas adaptativas:** generadores de patrones y lógica (ya hay multiplicación, división,
      fracciones y reglas).
- [ ] **Carga por mundo:** hoy se carga todo al inicio. Separar cuando lleguen los mundos 2 y 3.

### 5. Mundos 2 y 3
- [ ] Definir con Diego la historia de la Academia de Guardianas (Mundo 2) y la Agencia Medianoche
      (Mundo 3), y los fragmentos 2 y 3 del gran misterio. Hoy son portales bloqueados en el mapa.
- [ ] Respetar la restricción de propiedad intelectual de `CLAUDE.md`, sobre todo en el Mundo 3: nada
      de traje negro con perro.

### 6. Arte
- [ ] Reemplazar los provisionales listados en `TODO-ASSETS.md` si se compra Modern Interiors completo.
      La compra la hace Diego.
- [ ] Mantener `CREDITS.md` al día con cualquier asset o audio nuevo.

## Para arrancar la próxima sesión

1. Leer `CLAUDE.md`, este archivo, `README.md` y `TODO-ASSETS.md`.
2. `npm install && npm run dev`. Comprobar con `npx tsc --noEmit`, `npx eslint .` y `npx vitest run`.
3. Empezar por las observaciones de la prueba con la jugadora (punto 1) y la decisión del guardado
   (punto 3).

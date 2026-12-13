import Phaser from 'phaser';
import { GAME_H, GAME_W } from './config';
import { SCENES } from './scenes';
import { PixelZoomPlugin, RENDER_SCALE, updateCanvasSmoothing } from './render';
import { setupFullscreen } from './fullscreen';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W * RENDER_SCALE,
  height: GAME_H * RENDER_SCALE,
  backgroundColor: '#1b1030',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 2 },
  plugins: { scene: [{ key: 'pixelZoom', plugin: PixelZoomPlugin, mapping: 'pixelZoom' }] },
  scene: SCENES,
});

// En vertical (pantalla táctil) se muestra el aviso de girar el teléfono y se pausa el juego.
const portrait = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
const applyOrientation = () => {
  if (portrait.matches) game.loop.sleep();
  else {
    game.loop.wake();
    // Al girar, el contenedor cambia de tamaño mientras el juego dormía: hay que volver a ajustar la escala.
    requestAnimationFrame(() => game.scale.refresh());
  }
};
portrait.addEventListener('change', applyOrientation);
game.events.once(Phaser.Core.Events.READY, applyOrientation);

// Nitidez del lienzo según cuánto lo escale el navegador.
game.scale.on(Phaser.Scale.Events.RESIZE, () => updateCanvasSmoothing(game.canvas));
game.events.once(Phaser.Core.Events.READY, () => updateCanvasSmoothing(game.canvas));
setupFullscreen();

declare global {
  interface Window {
    __pulguita?: Phaser.Game;
  }
}
window.__pulguita = game;

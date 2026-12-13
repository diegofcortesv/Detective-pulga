import Phaser from 'phaser';
import { GAME_H, GAME_W } from './config';
import { SCENES } from './scenes';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#1b1030',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: { activePointers: 2 },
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

declare global {
  interface Window {
    __pulguita?: Phaser.Game;
  }
}
window.__pulguita = game;

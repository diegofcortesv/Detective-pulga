import Phaser from 'phaser';
import { GAME_H, GAME_W } from './config';

/**
 * El juego se diseña en 640x360, pero el lienzo se dibuja a un múltiplo entero de ese tamaño
 * cercano a la resolución real de la pantalla. Así el navegador no estira 640x360 a factores
 * como 2,625 (que deforma píxeles sueltos de caras y animaciones) y el arte se ve nítido.
 */
export function pickRenderScale(): number {
  const dpr = window.devicePixelRatio || 1;
  const long = Math.max(window.screen.width, window.screen.height) * dpr;
  const short = Math.min(window.screen.width, window.screen.height) * dpr;
  return Phaser.Math.Clamp(Math.ceil(Math.min(long / GAME_W, short / GAME_H)), 1, 3);
}

export const RENDER_SCALE = pickRenderScale();

/**
 * Cada escena sigue trabajando en coordenadas de 640x360: la cámara principal se acerca
 * RENDER_SCALE veces desde la esquina superior izquierda. Con el origen en (0,0), scrollX es el
 * borde izquierdo visible y los objetos fijos a la pantalla (scrollFactor 0) quedan en su sitio.
 */
export class PixelZoomPlugin extends Phaser.Plugins.ScenePlugin {
  boot() {
    this.systems?.events.on(Phaser.Scenes.Events.READY, this.apply, this);
  }

  private apply() {
    this.systems?.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
  }
}

/** Ancho visible del mundo, en coordenadas de juego. */
export function viewWidth(cam: Phaser.Cameras.Scene2D.Camera) {
  return cam.width / cam.zoom;
}

/**
 * Si el lienzo es más grande que lo que se ve, el navegador lo reduce con suavizado (parejo);
 * si es más pequeño, lo agranda con píxeles duros.
 */
export function updateCanvasSmoothing(canvas: HTMLCanvasElement) {
  const shown = canvas.getBoundingClientRect().height * (window.devicePixelRatio || 1);
  canvas.style.imageRendering = shown < canvas.height ? 'auto' : 'pixelated';
}

/**
 * Fondos de los cuartos. El piso y el zócalo son tiles del paquete Modern Interiors recoloreados
 * (`npm run sprites` los genera en public/assets/gen/tiles/); el papel tapiz de arriba se dibuja por código
 * porque la versión gratuita del paquete solo trae paredes lisas.
 */
import Phaser from 'phaser';
import { TILE } from '../../config';

/** Alto de la pared en pantalla (el fondo se genera a la mitad y se dibuja a escala 2). */
export const WALL_H = 144;
const WALL = WALL_H / 2;

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/**
 * Recepción del hotel a media resolución (cada píxel se ve de 2x2): papel tapiz rosa con rayas y rombos dorados,
 * boiserie de madera, zócalo y piso ajedrezado. Con dark=true es la versión nocturna del pasillo.
 */
export function receptionTexture(scene: Phaser.Scene, key: string, w: number, h: number, dark = false) {
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  const T = TILE / 2;
  const wallA = dark ? 0x4a2a5e : 0xf3a6c8;
  const wallB = dark ? 0x40244f : 0xeb98bf;
  const trim = dark ? 0x7a5a3a : 0xffd966;
  for (let x = 0; x < w; x += T) g.fillStyle((x / T) % 2 ? wallA : wallB, 1).fillRect(x, 0, T, WALL);
  for (let y = 10; y < WALL - 24; y += 12)
    for (let x = (y / 12) % 2 ? 8 : 0; x < w; x += 16) {
      g.fillStyle(trim, dark ? 0.35 : 0.7).fillRect(x + 3, y, 1, 1);
      g.fillStyle(trim, dark ? 0.2 : 0.45).fillRect(x + 2, y + 1, 3, 1).fillRect(x + 3, y + 2, 1, 1);
    }
  g.fillStyle(dark ? 0x2e1a3e : 0xc04784, 1).fillRect(0, 0, w, 3);
  g.fillStyle(trim, 1).fillRect(0, 3, w, 1);
  // boiserie
  g.fillStyle(trim, 1).fillRect(0, WALL - 23, w, 1);
  g.fillStyle(dark ? 0x3a2030 : 0xb8707e, 1).fillRect(0, WALL - 22, w, 22);
  for (let x = 2; x < w; x += 24) {
    g.fillStyle(dark ? 0x2e1828 : 0x8a4a5a, 1).fillRect(x, WALL - 19, 20, 14);
    g.fillStyle(dark ? 0x4a2a3a : 0xd08a98, 1).fillRect(x + 1, WALL - 18, 18, 12);
    g.fillStyle(dark ? 0x5a3448 : 0xe0a0ac, 1).fillRect(x + 1, WALL - 18, 18, 1);
  }
  g.fillStyle(dark ? 0x1e1028 : 0x5e2e40, 1).fillRect(0, WALL - 3, w, 3);
  // piso ajedrezado
  for (let y = WALL; y < h; y += T)
    for (let x = 0; x < w; x += T) {
      const odd = (x / T + (y - WALL) / T) % 2 === 1;
      g.fillStyle(dark ? (odd ? 0x2e1e48 : 0x3a2658) : odd ? 0xd9b8ec : 0xf6dff0, 1).fillRect(x, y, T, T);
      g.fillStyle(0xffffff, dark ? 0.04 : 0.35).fillRect(x, y, T - 1, 1);
    }
  g.fillStyle(0x1b1030, dark ? 0.5 : 0.18).fillRect(0, WALL, w, 3);
  g.fillStyle(0x1b1030, dark ? 0.3 : 0.08).fillRect(0, WALL + 3, w, 2);
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}

export interface RoomStyle {
  /** Clave de la textura del piso (tile repetible del paquete). */
  floor: string;
  /** Clave del zócalo (tile de 16x32 con moldura y guardaescoba). */
  wainscot: string;
  wallA: number;
  wallB: number;
  motif: number;
  /** Oscurece todo para la versión nocturna. */
  dark?: boolean;
}

export const ROOMS: Record<string, RoomStyle> = {
  hotel: { floor: 't_piso_hotel', wainscot: 't_zocalo_hotel', wallA: 0xf3a6c8, wallB: 0xeb98bf, motif: 0xffd966 },
  pasillo: { floor: 't_piso_hotel', wainscot: 't_zocalo_hotel', wallA: 0xf3a6c8, wallB: 0xeb98bf, motif: 0xffd966, dark: true },
  lab: { floor: 't_piso_lab', wainscot: 't_zocalo_lab', wallA: 0x5e4a8a, wallB: 0x56427f, motif: 0x7df9d0 },
  guarida: { floor: 't_piso_guarida', wainscot: 't_zocalo_guarida', wallA: 0xc9b4f4, wallB: 0xbba4ec, motif: 0xffffff },
};

/**
 * Cuarto a media resolución (se dibuja a escala 2): papel tapiz con rayas y motivos, zócalo del paquete y piso
 * del paquete repetido. Si faltan los tiles generados, cae al fondo dibujado por código.
 */
export function roomTexture(scene: Phaser.Scene, key: string, w: number, h: number, style: RoomStyle) {
  if (scene.textures.exists(key)) return key;
  if (!scene.textures.exists(style.floor) || !scene.textures.exists(style.wainscot)) return receptionTexture(scene, key, w, h, style.dark);
  const rt = scene.make.renderTexture({ width: w, height: h }, false);
  const g = scene.make.graphics({}, false);
  const T = TILE / 2;
  for (let x = 0; x < w; x += T) g.fillStyle((x / T) % 2 ? style.wallA : style.wallB, 1).fillRect(x, 0, T, WALL);
  for (let y = 9; y < WALL - 34; y += 12)
    for (let x = (y / 12) % 2 ? 8 : 0; x < w; x += 16) {
      g.fillStyle(style.motif, 0.7).fillRect(x + 3, y, 1, 1);
      g.fillStyle(style.motif, 0.45).fillRect(x + 2, y + 1, 3, 1).fillRect(x + 3, y + 2, 1, 1);
    }
  g.fillStyle(0x000000, 0.25).fillRect(0, 0, w, 3);
  rt.draw(g);
  const wain = scene.make.tileSprite({ x: 0, y: WALL - 32, width: w, height: 32, key: style.wainscot, origin: { x: 0, y: 0 } }, false);
  rt.draw(wain);
  const floor = scene.make.tileSprite({ x: 0, y: WALL, width: w, height: h - WALL, key: style.floor, origin: { x: 0, y: 0 } }, false);
  rt.draw(floor);
  const sh = scene.make.graphics({}, false);
  sh.fillStyle(0x1b1030, 0.22).fillRect(0, WALL, w, 3);
  sh.fillStyle(0x1b1030, 0.1).fillRect(0, WALL + 3, w, 2);
  if (style.dark) sh.fillStyle(0x0c0620, 0.62).fillRect(0, 0, w, h);
  rt.draw(sh);
  rt.saveTexture(key);
  [g, wain, floor, sh].forEach((o) => o.destroy());
  return key;
}

/** Cielo nocturno con estrellas y colinas para el título y el mapa. */
export function skyTexture(scene: Phaser.Scene, key: string, w: number, h: number) {
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  const bands = [0x1b1030, 0x24143e, 0x2e1a4c, 0x3a2060, 0x4a2a70, 0x5e3480];
  bands.forEach((c, i) => g.fillStyle(c, 1).fillRect(0, (i * h * 0.7) / bands.length, w, (h * 0.7) / bands.length + 1));
  const r = rng(7);
  for (let i = 0; i < 90; i++) {
    const big = r() > 0.85;
    g.fillStyle(r() > 0.7 ? 0xffd1e8 : 0xffffff, 0.5 + r() * 0.5).fillRect(Math.floor(r() * w), Math.floor(r() * h * 0.6), big ? 2 : 1, big ? 2 : 1);
  }
  g.fillStyle(0xfff3b0, 1).fillCircle(w * 0.82, h * 0.16, 18);
  g.fillStyle(0x2e1a4c, 1).fillCircle(w * 0.82 + 8, h * 0.16 - 5, 15);
  // colinas
  const hill = (y: number, amp: number, col: number, off: number) => {
    g.fillStyle(col, 1);
    for (let x = 0; x < w; x += 2) {
      const hy = y + Math.sin((x + off) / 60) * amp + Math.sin((x + off) / 23) * (amp / 3);
      g.fillRect(x, hy, 2, h - hy);
    }
  };
  hill(h * 0.62, 10, 0x4a2a70, 0);
  hill(h * 0.72, 8, 0x6a3a8a, 90);
  hill(h * 0.82, 6, 0x8a4aa0, 30);
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}

/** Guarida: cuarto lila con ventana redonda y piso de madera rosada. */
export function denTexture(scene: Phaser.Scene, key: string, w: number, h: number) {
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({}, false);
  for (let x = 0; x < w; x += TILE) g.fillStyle((x / TILE) % 2 ? 0xc9b4f4 : 0xbba4ec, 1).fillRect(x, 0, TILE, 120);
  for (let x = 8; x < w; x += 32) for (let y = 14; y < 100; y += 28) g.fillStyle(0xffffff, 0.5).fillRect(x, y, 2, 2);
  g.fillStyle(0x8f74d6, 1).fillRect(0, 114, w, 6);
  g.fillStyle(0x6a4fb0, 1).fillRect(0, 120, w, 4);
  for (let y = 124; y < h; y += 8)
    for (let x = (((y - 124) / 8) % 2) * 24 - 24; x < w; x += 48) {
      g.fillStyle(0xd08aa8, 1).fillRect(x, y, 47, 7);
      g.fillStyle(0xe8a8c0, 1).fillRect(x, y, 47, 1);
      g.fillStyle(0xb06a88, 1).fillRect(x + 46, y, 1, 7);
    }
  g.fillStyle(0x1b1030, 0.2).fillRect(0, 124, w, 5);
  g.generateTexture(key, w, h);
  g.destroy();
  return key;
}

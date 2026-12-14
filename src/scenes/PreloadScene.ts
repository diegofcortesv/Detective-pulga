import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { safeStorage } from '../systems/save';
import { initState } from '../systems/state';

interface AnimDef {
  key: string;
  atlas: string;
  frames: string[];
  fps: number;
  repeat: number;
}

const ATLASES = ['chars', 'portraits', 'props', 'interiors'] as const;
const TILES = ['piso_hotel', 'piso_lab', 'piso_guarida', 'zocalo_hotel', 'zocalo_lab', 'zocalo_guarida'];

declare global {
  interface Window {
    __pulguitaFixedImages?: string[];
  }
}

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    const g = this.add.graphics();
    const bar = (p: number) => {
      g.clear();
      g.fillStyle(COLORS.ink, 1).fillRoundedRect(GAME_W / 2 - 124, GAME_H / 2 - 12, 248, 24, 12);
      g.fillStyle(COLORS.pink, 1).fillRoundedRect(GAME_W / 2 - 120, GAME_H / 2 - 8, Math.max(16, 240 * p), 16, 8);
    };
    bar(0);
    this.load.on('progress', bar);
    const base = 'assets/gen/';
    // Cada build pide sus propios archivos: así un celular no mezcla un atlas viejo en caché con uno nuevo.
    const v = `?v=${__BUILD_ID__}`;
    // Los atlas se cargan como imagen + JSON por separado y se arman en create(), después de comprobar
    // que cada imagen llegó con su tamaño original (ver restoreImage).
    for (const a of ATLASES) {
      this.load.image(`${a}__img`, `${base}${a}.png${v}`);
      this.load.json(`${a}__atlas`, `${base}${a}.json${v}`);
    }
    for (const t of TILES) this.load.image(`t_${t}`, `${base}tiles/${t}.png${v}`);
    this.load.image('font', `${base}font.png${v}`);
    this.load.json('fontmeta', `${base}font.json${v}`);
    this.load.json('sizes', `${base}sizes.json${v}`);
    this.load.json('anims', `${base}anims.json${v}`);
  }

  create() {
    const sizes = (this.cache.json.get('sizes') ?? {}) as Record<string, [number, number]>;
    const fixed: string[] = [];
    for (const a of ATLASES) {
      const src = this.restoreImage(`${a}__img`, sizes[`${a}.png`], fixed);
      this.textures.addAtlas(a, src as HTMLImageElement, this.cache.json.get(`${a}__atlas`));
      this.textures.remove(`${a}__img`);
    }
    for (const t of TILES) this.replaceIfFixed(`t_${t}`, sizes[`tiles/${t}.png`], fixed);
    this.replaceIfFixed('font', sizes['font.png'], fixed);
    window.__pulguitaFixedImages = fixed;
    if (fixed.length) console.warn('Imágenes reescaladas por el servidor; se restauró su tamaño:', fixed.join(', '));

    const meta = this.cache.json.get('fontmeta') as { chars: string; width: number; height: number; perRow: number };
    const font = Phaser.GameObjects.RetroFont.Parse(this, {
      image: 'font',
      width: meta.width,
      height: meta.height,
      chars: meta.chars,
      charsPerRow: meta.perRow,
      'spacing.x': 0,
      'spacing.y': 0,
      'offset.x': 0,
      'offset.y': 0,
      lineSpacing: 1,
    });
    this.cache.bitmapFont.add('pixel', font);

    for (const a of this.cache.json.get('anims') as AnimDef[])
      this.anims.create({ key: a.key, frames: a.frames.map((f) => ({ key: a.atlas, frame: f })), frameRate: a.fps, repeat: a.repeat });

    this.makeTextures();

    const st = initState(safeStorage());
    audio.setEnabled(st.data.settings.sound);
    audio.softScares = st.data.settings.scare === 'suave';
    this.scene.start('Title');
  }

  /**
   * Algunos CDN (p. ej. la optimización de imágenes de Hostinger) entregan los PNG reescalados o
   * recomprimidos. Los sprites se recortan por coordenadas exactas, así que una imagen de otro tamaño
   * muestra trozos de otros personajes. Si el tamaño no coincide, se redibuja al original sin suavizado.
   */
  private restoreImage(key: string, size: [number, number] | undefined, fixed: string[]): HTMLImageElement | HTMLCanvasElement {
    const img = this.textures.get(key).getSourceImage() as HTMLImageElement;
    if (!size || (img.width === size[0] && img.height === size[1])) return img;
    fixed.push(`${key} ${img.width}x${img.height} -> ${size[0]}x${size[1]}`);
    const c = document.createElement('canvas');
    c.width = size[0];
    c.height = size[1];
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, size[0], size[1]);
    return c;
  }

  private replaceIfFixed(key: string, size: [number, number] | undefined, fixed: string[]) {
    const src = this.restoreImage(key, size, fixed);
    if (src instanceof HTMLCanvasElement) {
      this.textures.remove(key);
      this.textures.addCanvas(key, src);
    }
  }

  private makeTextures() {
    const g = this.make.graphics({}, false);
    g.fillStyle(0xffffff, 1).fillRect(0, 0, 2, 2);
    g.generateTexture('spark', 2, 2);
    g.clear().fillStyle(0xffffff, 1).fillRect(2, 0, 1, 5).fillRect(0, 2, 5, 1);
    g.generateTexture('star', 5, 5);
    g.clear().fillStyle(0xffffff, 1).fillRect(0, 0, 1, 1);
    g.generateTexture('px', 1, 1);
    g.destroy();
    // halo suave para luces (gradiente radial en canvas)
    const size = 128;
    const tex = this.textures.createCanvas('glow', size, size)!;
    const ctx = tex.getContext();
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }
}

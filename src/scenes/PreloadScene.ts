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
    this.load.atlas('chars', `${base}chars.png${v}`, `${base}chars.json${v}`);
    this.load.atlas('portraits', `${base}portraits.png${v}`, `${base}portraits.json${v}`);
    this.load.atlas('props', `${base}props.png${v}`, `${base}props.json${v}`);
    this.load.atlas('interiors', `${base}interiors.png${v}`, `${base}interiors.json${v}`);
    for (const t of ['piso_hotel', 'piso_lab', 'piso_guarida', 'zocalo_hotel', 'zocalo_lab', 'zocalo_guarida'])
      this.load.image(`t_${t}`, `${base}tiles/${t}.png${v}`);
    this.load.image('font', `${base}font.png${v}`);
    this.load.json('fontmeta', `${base}font.json${v}`);
    this.load.json('anims', `${base}anims.json${v}`);
  }

  create() {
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

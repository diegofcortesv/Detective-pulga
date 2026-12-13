import Phaser from 'phaser';
import { COLORS, MIN_TOUCH } from '../config';
import { audio } from '../systems/audio';
import { ptext } from './text';

export interface ButtonOpts {
  w?: number;
  h?: number;
  icon?: string;
  fill?: number;
  textColor?: number;
  scale?: number;
  depth?: number;
}

/** Botón grande para dedos: mínimo 48 px de juego, se hunde al tocarlo y suena. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  label?: Phaser.GameObjects.BitmapText;
  private enabled = true;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, onTap: () => void, o: ButtonOpts = {}) {
    super(scene, x, y);
    const scale = o.scale ?? 2;
    const textW = text ? text.length * 6 * scale : 0;
    const iconW = o.icon ? 32 : 0;
    const w = Math.max(MIN_TOUCH, o.w ?? textW + iconW + (text && o.icon ? 8 : 0) + 24);
    const h = Math.max(MIN_TOUCH, o.h ?? MIN_TOUCH);
    this.bg = scene.add.graphics();
    this.draw(w, h, o.fill ?? COLORS.pink);
    this.add(this.bg);
    let cx = -((iconW + (text && o.icon ? 8 : 0) + textW) / 2);
    if (o.icon) {
      this.add(scene.add.image(cx + 16, 0, 'props', o.icon).setScale(2));
      cx += iconW + (text ? 8 : 0);
    }
    if (text) {
      this.label = ptext(scene, cx, -1, text, { scale, color: o.textColor ?? COLORS.ink, shadow: false, origin: [0, 0.5] });
      this.add(this.label);
    }
    this.setSize(w, h);
    this.setInteractive({ useHandCursor: true });
    // Solo cuenta un toque que empieza y termina en el botón: un dedo que se suelta encima tras tocar otra
    // cosa (por ejemplo, la caja de diálogo) no lo activa.
    let down = false;
    this.on('pointerdown', () => {
      if (!this.enabled) return;
      down = true;
      this.setScale(0.92);
      audio.tap();
    });
    this.on('pointerout', () => {
      down = false;
      this.setScale(1);
    });
    this.on('pointerup', () => {
      this.setScale(1);
      if (!this.enabled || !down) return;
      down = false;
      onTap();
    });
    if (o.depth !== undefined) this.setDepth(o.depth);
    scene.add.existing(this);
  }

  private draw(w: number, h: number, fill: number) {
    const g = this.bg;
    g.clear();
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(-w / 2 + 2, -h / 2 + 3, w, h, 10);
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 12);
    g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    g.fillStyle(0xffffff, 0.35).fillRoundedRect(-w / 2 + 4, -h / 2 + 3, w - 8, 6, 3);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.setAlpha(on ? 1 : 0.5);
    return this;
  }
}

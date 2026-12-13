import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { goTo, sparkle, squash } from '../ui/fx';
import { SpeechBubble } from '../ui/SpeechBubble';
import { ptext } from '../ui/text';
import { denTexture } from './art/backdrops';

const FLOOR_Y = 124;

/** Objetos decorativos de la guarida: precio y si van en la pared o en el piso. */
export const DEN_ITEMS = [
  { id: 'peluche', price: 6, wall: false, scale: 3 },
  { id: 'lampara_luna', price: 8, wall: false, scale: 3 },
  { id: 'poster', price: 10, wall: true, scale: 2 },
] as const;

type DenItem = (typeof DEN_ITEMS)[number];

/**
 * Guarida de Pulguita: un cuarto propio donde gastar cristales. Se compra en la tienda, se toca el piso (o la
 * pared, para el póster) para ponerlo y luego se puede arrastrar. Todo queda guardado.
 */
export class DenScene extends Phaser.Scene {
  private placing?: DenItem;
  private shop?: Phaser.GameObjects.Container;
  private crystals!: CrystalCounter;
  private tip!: Phaser.GameObjects.BitmapText;
  private objects = new Map<string, Phaser.GameObjects.Image>();

  constructor() {
    super('Den');
  }

  create() {
    this.placing = undefined;
    this.shop = undefined;
    this.objects.clear();
    this.cameras.main.fadeIn(300, 27, 16, 48);
    audio.playMusic('guarida');
    this.add.image(0, 0, denTexture(this, 'den', GAME_W, GAME_H)).setOrigin(0);
    // ventana redonda con la luna
    const w = this.add.graphics();
    w.fillStyle(COLORS.ink, 1).fillCircle(150, 60, 34);
    w.fillStyle(0x2e1a4c, 1).fillCircle(150, 60, 30);
    w.fillStyle(0xfff3b0, 1).fillCircle(160, 52, 10);
    w.fillStyle(0x2e1a4c, 1).fillCircle(165, 48, 8);
    w.lineStyle(3, COLORS.ink, 1).lineBetween(120, 60, 180, 60).lineBetween(150, 30, 150, 90);
    this.add.image(470, 220, 'props', 'cama').setScale(3).setOrigin(0.5, 1).setDepth(220);
    this.add.image(300, 240, 'props', 'alfombra').setScale(2).setOrigin(0.5, 0.5).setDepth(1);

    const pul = this.add.sprite(250, 280, 'chars', 'pulguita/down_0').setScale(3).setOrigin(0.5, 1).setDepth(280).play('pulguita_idle_down');
    const lumi = this.add.sprite(330, 250, 'chars', 'lumi/left_0').setScale(3).setOrigin(0.5, 1).setDepth(281).play('lumi_idle_left');
    this.tweens.add({ targets: lumi, y: 244, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    pul.setInteractive().on('pointerup', () => {
      pul.play('pulguita_celebrate');
      sparkle(this, pul.x, pul.y - 60, 10);
      audio.success();
      pul.once(Phaser.Animations.Events.ANIMATION_REPEAT, () => pul.play('pulguita_idle_down'));
    });

    for (const p of state().data.den.placed) {
      const def = DEN_ITEMS.find((d) => d.id === p.id);
      if (def) this.spawn(def, p.x, p.y);
    }

    ptext(this, GAME_W / 2, 24, t('den.title'), { scale: 3, color: COLORS.cream, origin: [0.5, 0.5], depth: 8000 });
    this.tip = ptext(this, GAME_W / 2, 52, '', { color: COLORS.gold, origin: [0.5, 0.5], depth: 8000 });
    this.crystals = new CrystalCounter(this);
    new Button(this, GAME_W - 34, 30, '', () => goTo(this, 'Map'), { icon: 'icon_mapa', w: 52, fill: COLORS.cream });
    new Button(this, GAME_W - 80, GAME_H - 34, t('den.shop'), () => this.toggleShop(), { icon: 'icon_bolsa', fill: COLORS.pink });

    this.input.on('pointerup', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (!this.placing || over.length) return;
      this.place(this.placing, p.x, p.y);
    });
    if (state().data.den.placed.length) this.tip.setText(t('den.move'));
  }

  private clampPos(def: DenItem, x: number, y: number) {
    const cx = Phaser.Math.Clamp(x, 40, GAME_W - 40);
    const cy = def.wall ? Phaser.Math.Clamp(y, 76, FLOOR_Y - 40) : Phaser.Math.Clamp(y, FLOOR_Y + 40, GAME_H - 70);
    return { x: Math.round(cx), y: Math.round(cy) };
  }

  private spawn(def: DenItem, x: number, y: number) {
    const img = this.add.image(x, y, 'props', def.id).setScale(def.scale).setOrigin(0.5, def.wall ? 0.5 : 1).setDepth(def.wall ? 5 : y);
    img.setInteractive({ draggable: true, useHandCursor: true });
    this.input.setDraggable(img);
    img.on('drag', (_p: Phaser.Input.Pointer, dx: number, dy: number) => {
      const c = this.clampPos(def, dx, dy);
      img.setPosition(c.x, c.y).setDepth(def.wall ? 5 : c.y);
    });
    img.on('dragend', () => {
      this.save(def.id, img.x, img.y);
      audio.click();
    });
    if (def.id === 'lampara_luna') {
      const glow = this.add.image(x, y - 70, 'glow').setTint(COLORS.gold).setAlpha(0.35).setScale(0.9).setBlendMode(Phaser.BlendModes.ADD);
      img.on('drag', () => glow.setPosition(img.x, img.y - 70));
      this.tweens.add({ targets: glow, alpha: 0.2, duration: 1400, yoyo: true, repeat: -1 });
    }
    this.objects.set(def.id, img);
    return img;
  }

  private save(id: string, x: number, y: number) {
    const s = state();
    const list = s.data.den.placed.filter((p) => p.id !== id);
    list.push({ id, x, y });
    s.data.den.placed = list;
    s.save();
  }

  private place(def: DenItem, x: number, y: number) {
    const c = this.clampPos(def, x, y);
    this.placing = undefined;
    const img = this.spawn(def, c.x, c.y);
    squash(this, img, 0.2);
    sparkle(this, c.x, c.y - 20, 14);
    audio.success();
    this.save(def.id, c.x, c.y);
    this.tip.setText(t('den.move'));
  }

  private toggleShop() {
    if (this.shop) {
      this.shop.destroy();
      this.shop = undefined;
      return;
    }
    const s = state();
    const c = this.add.container(0, 0).setDepth(9000);
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(40, 80, GAME_W - 80, 200, 18);
    g.fillStyle(0x3a2260, 1).fillRoundedRect(44, 84, GAME_W - 88, 192, 16);
    c.add(g);
    c.add(ptext(this, GAME_W / 2, 104, t('den.shop'), { scale: 2, color: COLORS.pink, origin: [0.5, 0.5] }));
    DEN_ITEMS.forEach((def, i) => {
      const x = 140 + i * 180;
      const card = this.add.graphics();
      card.fillStyle(COLORS.cream, 1).fillRoundedRect(x - 76, 124, 152, 140, 12);
      c.add(card);
      c.add(this.add.image(x, 168, 'props', def.id).setScale(def.id === 'poster' ? 2 : 2.5));
      c.add(ptext(this, x, 206, t(`den.${def.id}`), { scale: 1, color: COLORS.ink, shadow: false, origin: [0.5, 0.5] }));
      const owned = s.data.den.owned.includes(def.id);
      const placed = this.objects.has(def.id);
      const label = owned ? (placed ? t('den.owned') : t('den.placeShort')) : String(def.price);
      const btn = new Button(this, x, 238, label, () => this.buy(def), {
        icon: owned ? undefined : 'cristal',
        w: 130,
        fill: owned ? COLORS.lilac : COLORS.gold,
      });
      if (owned && placed) btn.setEnabled(false);
      c.add(btn);
    });
    this.shop = c;
  }

  private buy(def: DenItem) {
    const s = state();
    if (!s.data.den.owned.includes(def.id)) {
      if (!s.spend(def.price)) {
        audio.boing();
        new SpeechBubble(this, t('den.needMore'), { x: GAME_W / 2, y: 120 }, { voice: 'lumi' });
        return;
      }
      s.data.den.owned.push(def.id);
      s.save();
      audio.crystal();
      this.crystals.sync();
    }
    this.toggleShop();
    this.placing = def;
    this.tip.setText(def.wall ? t('den.placeWall') : t('den.place'));
  }
}

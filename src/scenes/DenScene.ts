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
import { ROOMS, roomTexture, WALL_H } from './art/backdrops';

const FLOOR_Y = WALL_H;

export interface DenItem {
  id: string;
  price: number;
  /** Atlas y frame del dibujo. */
  atlas: 'props' | 'interiors';
  frame: string;
  scale: number;
  /** Va colgado en la pared. */
  wall?: boolean;
  /** Va en el piso por debajo de todo (alfombras). */
  decal?: boolean;
}

/** Objetos de la guarida: los primeros son arte propio y el resto sale del paquete Modern Interiors. */
export const DEN_ITEMS: DenItem[] = [
  { id: 'peluche', price: 6, atlas: 'props', frame: 'peluche', scale: 3 },
  { id: 'lampara_luna', price: 8, atlas: 'props', frame: 'lampara_luna', scale: 3 },
  { id: 'poster', price: 10, atlas: 'props', frame: 'poster', scale: 2, wall: true },
  { id: 'globo', price: 4, atlas: 'interiors', frame: 'globo', scale: 2 },
  { id: 'cuadro', price: 4, atlas: 'interiors', frame: 'cuadro_b', scale: 2, wall: true },
  { id: 'palma', price: 5, atlas: 'interiors', frame: 'palma', scale: 2 },
  { id: 'lampara_pie', price: 7, atlas: 'interiors', frame: 'lampara_pie', scale: 2 },
  { id: 'estante', price: 8, atlas: 'interiors', frame: 'estante_libros', scale: 2 },
  { id: 'alfombra', price: 9, atlas: 'interiors', frame: 'alfombra_rosa', scale: 2, decal: true },
  { id: 'sofa', price: 12, atlas: 'interiors', frame: 'sofa_rosa', scale: 2 },
];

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
    this.add.image(0, 0, roomTexture(this, 'den', GAME_W / 2, GAME_H / 2, ROOMS.guarida)).setOrigin(0).setScale(2);
    // ventana redonda con la luna
    const w = this.add.graphics();
    w.fillStyle(COLORS.ink, 1).fillCircle(150, 60, 34);
    w.fillStyle(0x2e1a4c, 1).fillCircle(150, 60, 30);
    w.fillStyle(0xfff3b0, 1).fillCircle(160, 52, 10);
    w.fillStyle(0x2e1a4c, 1).fillCircle(165, 48, 8);
    w.lineStyle(3, COLORS.ink, 1).lineBetween(120, 60, 180, 60).lineBetween(150, 30, 150, 90);
    this.add.image(470, 220, 'props', 'cama').setScale(3).setOrigin(0.5, 1).setDepth(220);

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
      this.place(this.placing, p.worldX, p.worldY);
    });
    if (state().data.den.placed.length) this.tip.setText(t('den.move'));
  }

  private clampPos(def: DenItem, x: number, y: number) {
    const cx = Phaser.Math.Clamp(x, 40, GAME_W - 40);
    const cy = def.wall ? Phaser.Math.Clamp(y, 40, FLOOR_Y - 80) : def.decal ? Phaser.Math.Clamp(y, FLOOR_Y + 50, GAME_H - 60) : Phaser.Math.Clamp(y, FLOOR_Y + 30, GAME_H - 70);
    return { x: Math.round(cx), y: Math.round(cy) };
  }

  private spawn(def: DenItem, x: number, y: number) {
    const depthOf = (yy: number) => (def.wall ? 5 : def.decal ? 2 : yy);
    const img = this.add.image(x, y, def.atlas, def.frame).setScale(def.scale).setOrigin(0.5, def.wall || def.decal ? 0.5 : 1).setDepth(depthOf(y));
    img.setInteractive({ draggable: true, useHandCursor: true });
    this.input.setDraggable(img);
    img.on('drag', (_p: Phaser.Input.Pointer, dx: number, dy: number) => {
      const c = this.clampPos(def, dx, dy);
      img.setPosition(c.x, c.y).setDepth(depthOf(c.y));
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
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.ink, 0.5).setOrigin(0).setInteractive().on('pointerup', () => this.toggleShop()));
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(14, 66, GAME_W - 28, 262, 18);
    g.fillStyle(0x3a2260, 1).fillRoundedRect(18, 70, GAME_W - 36, 254, 16);
    c.add(g);
    c.add(ptext(this, GAME_W / 2, 88, t('den.shop'), { scale: 2, color: COLORS.pink, origin: [0.5, 0.5] }));
    const cols = 5;
    const cw = 116;
    const ch = 106;
    DEN_ITEMS.forEach((def, i) => {
      const x = GAME_W / 2 + ((i % cols) - (cols - 1) / 2) * (cw + 4);
      const y = 162 + Math.floor(i / cols) * (ch + 6);
      const owned = s.data.den.owned.includes(def.id);
      const placed = this.objects.has(def.id);
      const card = this.add.container(x, y);
      const bg = this.add.graphics();
      bg.fillStyle(COLORS.ink, 1).fillRoundedRect(-cw / 2 - 2, -ch / 2 - 2, cw + 4, ch + 4, 12);
      bg.fillStyle(owned ? 0xead6f7 : COLORS.cream, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
      const fr = this.textures.getFrame(def.atlas, def.frame);
      const k = Math.min(3, 44 / Math.max(fr.width, fr.height));
      const icon = this.add.image(0, -16, def.atlas, def.frame).setScale(k);
      const name = ptext(this, 0, 18, t(`den.${def.id}`), { scale: 1, color: COLORS.ink, shadow: false, origin: [0.5, 0.5], maxWidth: cw - 8, align: 'center' });
      const price = owned
        ? ptext(this, 0, 38, placed ? t('den.owned') : t('den.placeShort'), { color: COLORS.purple, shadow: false, origin: [0.5, 0.5] })
        : ptext(this, 6, 38, String(def.price), { color: COLORS.pinkDark, shadow: false, origin: [0.5, 0.5] });
      card.add([bg, icon, name, price]);
      if (!owned) card.add(this.add.image(-16, 38, 'props', 'cristal').setScale(1.5));
      card.setSize(cw, ch).setInteractive({ useHandCursor: true });
      if (owned && placed) card.setAlpha(0.6);
      else {
        let down = false;
        card.on('pointerdown', () => {
          down = true;
          card.setScale(0.94);
          audio.tap();
        });
        card.on('pointerout', () => {
          down = false;
          card.setScale(1);
        });
        card.on('pointerup', () => {
          card.setScale(1);
          if (down) this.buy(def);
          down = false;
        });
      }
      c.add(card);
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

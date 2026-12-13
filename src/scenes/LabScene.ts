import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { DialogueRunner, type NodeView } from '../systems/dialogue/runner';
import type { DialogueFile } from '../systems/dialogue/types';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { DialogueBox } from '../ui/DialogueBox';
import { goTo, sparkle, squash, twinkle } from '../ui/fx';
import { ptext } from '../ui/text';
import { ROOMS, roomTexture, WALL_H } from './art/backdrops';
import lab from '../data/dialogue/lab.json';

const FILE = lab as DialogueFile;
const DOOR_X = 470;
const TABLE_X = 330;
const TABLE_Y = 250;
const POTION_COLORS = [0xff6fb5, 0x43c6b0, 0xffc93a];

/**
 * Laboratorio secreto bajo el piano. Es una sola pantalla: se toca lo que se quiere revisar. La mesa abre las
 * pociones; cada poción enciende una luz de la puerta del fondo, y con las tres la puerta se abre.
 */
export class LabScene extends Phaser.Scene {
  private box!: DialogueBox;
  private crystals!: CrystalCounter;
  private busy = false;
  private pul!: Phaser.GameObjects.Sprite;
  private lumi!: Phaser.GameObjects.Sprite;

  constructor() {
    super('Lab');
  }

  create() {
    this.busy = false;
    this.cameras.main.fadeIn(300, 27, 16, 48);
    audio.playMusic('terminal');
    this.add.image(0, 0, roomTexture(this, 'lab', GAME_W / 2, GAME_H / 2, ROOMS.lab)).setOrigin(0).setScale(2);

    // decoración del paquete
    this.add.image(118, 58, 'interiors', 'mapa_mundo').setScale(2).setOrigin(0.5, 0);
    this.add.image(226, WALL_H + 6, 'interiors', 'estante_botellas').setScale(2).setOrigin(0.5, 1);
    this.add.image(350, 52, 'interiors', 'cuadro_c').setScale(2).setOrigin(0.5, 0);
    const lamp = this.add.image(54, WALL_H + 40, 'interiors', 'lampara_pie').setScale(2).setOrigin(0.5, 1);
    const glow = this.add.image(lamp.x, lamp.y - 80, 'glow').setTint(COLORS.mint).setAlpha(0.25).setScale(0.8).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.12, duration: 1500, yoyo: true, repeat: -1 });

    this.drawDoor();
    this.drawTable();
    this.add.image(584, WALL_H + 6, 'interiors', 'estante_libros').setScale(2).setOrigin(0.5, 1);
    this.tappable(this.add.image(560, 330, 'interiors', 'globo').setScale(3).setOrigin(0.5, 1).setDepth(330), 'globo');

    this.pul = this.add.sprite(170, 340, 'chars', 'pulguita/right_0').setScale(3).setOrigin(0.5, 1).setDepth(330).play('pulguita_idle_right');
    this.lumi = this.add.sprite(104, 296, 'chars', 'lumi/right_0').setScale(3).setOrigin(0.5, 1).setDepth(331).play('lumi_idle_right');
    this.tweens.add({ targets: this.lumi, y: 288, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.lumi.setInteractive({ useHandCursor: true }).on('pointerup', () => this.hint());

    ptext(this, GAME_W / 2, 24, t('lab.title'), { scale: 2, color: COLORS.mint, origin: [0.5, 0.5], depth: 8000 });
    this.crystals = new CrystalCounter(this);
    new Button(this, GAME_W - 56, 30, t('lab.back'), () => this.leave(), { fill: COLORS.cream, textColor: COLORS.ink, w: 96, depth: 9000 });
    this.box = new DialogueBox(this);

    this.time.addEvent({ delay: 1600, loop: true, callback: () => twinkle(this, Phaser.Math.Between(260, 400), Phaser.Math.Between(200, 240)) });
    this.time.delayedCall(400, () => {
      if (!state().flag('lab_intro')) void this.talk('intro');
    });
  }

  // ---------- Dibujo ----------

  /** Puerta del fondo con tres luces, una por poción. Abierta cuando están las tres. */
  private drawDoor() {
    const s = state();
    const open = s.flag('pociones_listas');
    const g = this.add.graphics().setDepth(5);
    const x0 = DOOR_X - 40;
    const top = WALL_H - 110;
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(x0 - 6, top - 6, 92, 116, { tl: 40, tr: 40, bl: 0, br: 0 });
    if (open) {
      g.fillStyle(0x0c0620, 1).fillRoundedRect(x0, top, 80, 110, { tl: 36, tr: 36, bl: 0, br: 0 });
      g.fillStyle(COLORS.gold, 0.25).fillRect(x0 + 8, top + 60, 64, 50);
    } else {
      g.fillStyle(0x8a5a3a, 1).fillRoundedRect(x0, top, 80, 110, { tl: 36, tr: 36, bl: 0, br: 0 });
      g.fillStyle(0x6a4028, 1).fillRect(x0 + 38, top + 4, 4, 106);
      g.fillStyle(COLORS.gold, 1).fillCircle(x0 + 30, top + 64, 4).fillCircle(x0 + 50, top + 64, 4);
    }
    for (let i = 0; i < 3; i++) {
      const on = s.flag(`pocion_${i + 1}`);
      const x = DOOR_X - 26 + i * 26;
      g.fillStyle(COLORS.ink, 1).fillCircle(x, top + 26, 10);
      g.fillStyle(on ? POTION_COLORS[i] : 0x3a2a58, 1).fillCircle(x, top + 26, 7);
      if (on) this.add.image(x, top + 26, 'glow').setTint(POTION_COLORS[i]).setAlpha(0.5).setScale(0.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(6);
    }
    const zone = this.add.zone(DOOR_X, top + 40, 110, 150).setDepth(6);
    this.tappable(zone, 'puerta');
  }

  private drawTable() {
    const g = this.add.graphics().setDepth(TABLE_Y);
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(TABLE_X - 104, TABLE_Y - 40, 208, 30, 6);
    g.fillStyle(0x9a6048, 1).fillRoundedRect(TABLE_X - 100, TABLE_Y - 37, 200, 24, 4);
    g.fillStyle(0xb8785a, 1).fillRect(TABLE_X - 100, TABLE_Y - 37, 200, 5);
    g.fillStyle(COLORS.ink, 1).fillRect(TABLE_X - 92, TABLE_Y - 14, 10, 40).fillRect(TABLE_X + 82, TABLE_Y - 14, 10, 40);
    g.fillStyle(0x6a4028, 1).fillRect(TABLE_X - 90, TABLE_Y - 13, 6, 38).fillRect(TABLE_X + 84, TABLE_Y - 13, 6, 38);
    const frames = ['frasco_a', 'frasco_c', 'frasco_e', 'frasco_b'];
    frames.forEach((f, i) => this.add.image(TABLE_X - 66 + i * 44, TABLE_Y - 34, 'interiors', f).setScale(2).setOrigin(0.5, 1).setDepth(TABLE_Y + 1));
    // vapor que sube de la mesa: invita a tocarla
    this.time.addEvent({
      delay: 700,
      loop: true,
      callback: () => {
        const b = this.add.circle(TABLE_X + Phaser.Math.Between(-60, 60), TABLE_Y - 60, Phaser.Math.Between(3, 6), Phaser.Utils.Array.GetRandom(POTION_COLORS), 0.7).setDepth(TABLE_Y + 2);
        this.tweens.add({ targets: b, y: b.y - 40, alpha: 0, duration: 1400, onComplete: () => b.destroy() });
      },
    });
    if (!state().flag('sombras_limpias')) this.drawShadows();
    const zone = this.add.zone(TABLE_X, TABLE_Y - 40, 230, 110).setDepth(TABLE_Y + 3);
    this.tappable(zone, 'mesa');
  }

  /** Sombras flotando sobre la mesa hasta que se hace la puntería. */
  private drawShadows() {
    for (let i = 0; i < 4; i++) {
      const x = TABLE_X - 75 + i * 50;
      const y = TABLE_Y - 58 + (i % 2) * 14;
      const g = this.add.graphics().setDepth(TABLE_Y + 2).setPosition(x, y);
      g.fillStyle(0x1b0f33, 0.9).fillEllipse(0, 0, 44, 36);
      for (let k = -1; k <= 1; k++) g.fillCircle(k * 11, 14, 7);
      g.fillStyle(0xffffff, 1).fillEllipse(-8, -6, 6, 8).fillEllipse(8, -6, 6, 8);
      this.tweens.add({ targets: g, y: y - 8, duration: 900 + i * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private tappable(obj: Phaser.GameObjects.GameObject & { on: Phaser.GameObjects.GameObject['on'] }, node: string) {
    let down = false;
    (obj as Phaser.GameObjects.Zone).setInteractive({ useHandCursor: true });
    obj.on('pointerdown', () => (down = true));
    obj.on('pointerout', () => (down = false));
    obj.on('pointerup', () => {
      if (!down) return;
      down = false;
      if (obj instanceof Phaser.GameObjects.Image) squash(this, obj, 0.08);
      void this.talk(node);
    });
  }

  // ---------- Diálogo ----------

  private async talk(nodeId: string) {
    if (this.busy || this.box.showing) return;
    this.busy = true;
    const runner = new DialogueRunner(FILE, state());
    let v: NodeView | null = runner.open(nodeId);
    while (v) {
      await this.box.play(v.bubbles);
      this.apply(v);
      if (v.node.action) {
        this.box.close();
        this.doAction(v.node.action);
        return;
      }
      v = v.node.next ? runner.open(v.node.next) : null;
    }
    this.box.close();
    this.busy = false;
  }

  private apply(v: NodeView) {
    const s = state();
    for (const [k, val] of Object.entries(v.node.set ?? {})) s.setFlag(k, val);
    for (const id of v.node.give ?? []) if (s.addItem(id)) this.showItem(id);
    if (v.node.reward) {
      const n = s.reward(v.node.reward.id, v.node.reward.n);
      if (n) {
        audio.crystal();
        sparkle(this, DOOR_X, WALL_H, 14);
        this.crystals.fly(n, DOOR_X, WALL_H);
      }
    }
    s.save();
  }

  private showItem(id: string) {
    audio.pickup();
    const img = this.add.image(DOOR_X, WALL_H + 20, 'props', `item_${id}`).setScale(3).setDepth(9600);
    sparkle(this, img.x, img.y, 16);
    this.tweens.add({ targets: img, y: img.y - 30, scale: 4, duration: 500, ease: 'Back.easeOut', yoyo: true, hold: 700, onComplete: () => img.destroy() });
  }

  private doAction(action: string) {
    switch (action) {
      case 'punteria':
        goTo(this, 'Aim');
        break;
      case 'pociones':
        goTo(this, 'Potion');
        break;
      case 'salir_lab':
        this.pul.play('pulguita_celebrate');
        this.time.delayedCall(900, () => this.leave(true));
        break;
      default:
        this.busy = false;
    }
  }

  /** Lumi da la pista según lo que falte. */
  private hint() {
    if (this.busy || this.box.showing) return;
    squash(this, this.lumi, 0.1);
    void this.box.play([{ who: 'lumi', face: 'pensativa', text: state().flag('pociones_listas') ? t('lab.hintDoor') : state().flag('sombras_limpias') ? t('lab.hintTable') : t('lab.hintShadows') }]).then(() => this.box.close());
  }

  private leave(force = false) {
    if (!force && (this.busy || this.box.showing)) return;
    this.registry.set('receptionSpawn', { x: 840, y: 300 });
    goTo(this, 'Reception');
  }
}

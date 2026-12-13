import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from './Button';
import { pinToScreen } from './pin';
import { ptext } from './text';
import { sparkle } from './fx';

const SLOT = 52;
const BAR_H = 72;

/**
 * Inventario: pestaña abajo a la derecha que despliega una barra con las pistas. Tocar una pista la abre en
 * grande (zoom y giro suave). En modo "presentar" la jugadora elige la pista que muestra como evidencia.
 */
export class InventoryBar extends Phaser.GameObjects.Container {
  private tab: Button;
  private badge: Phaser.GameObjects.BitmapText;
  private bar: Phaser.GameObjects.Container;
  private isOpen = false;
  private presenting?: (id: string | null) => void;
  private modal?: Phaser.GameObjects.Container;
  private title?: Phaser.GameObjects.BitmapText;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    this.setScrollFactor(0).setDepth(9200);
    this.tab = new Button(scene, GAME_W - 34, GAME_H - 32, '', () => this.toggle(), { icon: 'icon_bolsa', w: 52, h: 48, fill: COLORS.lilac });
    this.badge = ptext(scene, GAME_W - 14, GAME_H - 52, '', { scale: 2, color: COLORS.gold, origin: [0.5, 0.5] });
    this.bar = scene.add.container(0, GAME_H);
    this.add([this.bar, this.tab, this.badge]);
    scene.add.existing(this);
    this.refresh();
    this.pin();
  }

  /** Fija toda la jerarquía a la pantalla: el toque de los hijos no debe sumar el desplazamiento de cámara. */
  private pin() {
    pinToScreen(this);
  }

  /** Posición de pantalla de la pestaña (para que las pistas nuevas vuelen hacia ella). */
  get tabPos() {
    return { x: this.tab.x, y: this.tab.y };
  }

  setHidden(hidden: boolean) {
    this.tab.setVisible(!hidden);
    this.badge.setVisible(!hidden);
    if (hidden && this.isOpen) this.toggle(false);
  }

  refresh() {
    const items = state().data.inventory;
    this.badge.setText(items.length ? String(items.length) : '');
    this.bar.removeAll(true);
    const g = this.scene.add.graphics();
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(6, -2, GAME_W - 76, BAR_H + 10, 14);
    g.fillStyle(0x3a2260, 1).fillRoundedRect(9, 1, GAME_W - 82, BAR_H + 4, 12);
    this.bar.add(g);
    if (!items.length) this.bar.add(ptext(this.scene, 24, BAR_H / 2, t('ui.inventoryEmpty'), { origin: [0, 0.5], color: COLORS.pinkSoft }));
    items.forEach((id, i) => {
      const x = 20 + i * (SLOT + 10) + SLOT / 2;
      const slot = this.scene.add.container(x, BAR_H / 2);
      const sg = this.scene.add.graphics();
      sg.fillStyle(COLORS.ink, 1).fillRoundedRect(-SLOT / 2 - 2, -SLOT / 2 - 2, SLOT + 4, SLOT + 4, 10);
      sg.fillStyle(COLORS.pinkSoft, 1).fillRoundedRect(-SLOT / 2, -SLOT / 2, SLOT, SLOT, 9);
      slot.add([sg, this.scene.add.image(0, 0, 'props', `item_${id}`).setScale(2.5)]);
      slot.setSize(SLOT, SLOT).setInteractive({ useHandCursor: true });
      slot.on('pointerup', () => {
        audio.tap();
        this.inspect(id);
      });
      this.bar.add(slot);
    });
    this.pin();
  }

  toggle(force?: boolean) {
    this.isOpen = force ?? !this.isOpen;
    if (this.isOpen) this.refresh();
    this.scene.tweens.add({ targets: this.bar, y: this.isOpen ? GAME_H - BAR_H - 4 : GAME_H, duration: 200, ease: 'Back.easeOut' });
    if (!this.isOpen) this.closeModal();
  }

  /** Tocar fuera cierra la barra (salvo que se esté eligiendo evidencia o mirando una pista). */
  closeIfIdle(): boolean {
    if (!this.isOpen || this.presenting || this.modal) return false;
    this.toggle(false);
    return true;
  }

  get opened() {
    return this.isOpen || !!this.modal;
  }

  /** Pista nueva: el ícono vuela desde (sx, sy) hasta la pestaña. */
  collect(id: string, sx: number, sy: number) {
    // Por encima de la caja de diálogo (profundidad 9500) y en la mitad de arriba, para que siempre se vea.
    sy = Math.min(sy, 170);
    sx = Phaser.Math.Clamp(sx, 60, GAME_W - 60);
    const icon = this.scene.add.image(sx, sy, 'props', `item_${id}`).setScrollFactor(0).setDepth(9700).setScale(1);
    const label = ptext(this.scene, sx, sy - 34, t('ui.newItem'), { scale: 2, color: COLORS.gold, origin: [0.5, 0.5], depth: 9700 }).setScrollFactor(0);
    audio.pickup();
    this.scene.tweens.add({ targets: icon, scale: 4, y: sy - 20, duration: 300, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: icon,
      x: this.tab.x,
      y: this.tab.y,
      scale: 1.5,
      angle: 360,
      delay: 700,
      duration: 500,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        icon.destroy();
        sparkle(this.scene, this.tab.x, this.tab.y, 10).setScrollFactor(0).setDepth(9700);
        this.scene.tweens.add({ targets: this.tab, scale: { from: 1.3, to: 1 }, duration: 200 });
        this.refresh();
      },
    });
    this.scene.tweens.add({ targets: label, alpha: 0, y: sy - 50, delay: 1000, duration: 400, onComplete: () => label.destroy() });
  }

  /** Abre el inventario para elegir una evidencia. Resuelve con el id o null si se cierra. */
  present(): Promise<string | null> {
    return new Promise((resolve) => {
      this.presenting = resolve;
      this.title?.destroy();
      this.title = ptext(this.scene, GAME_W / 2, GAME_H - BAR_H - 28, t('accuse.title'), { color: COLORS.gold, origin: [0.5, 0.5], scale: 2 });
      this.add(this.title);
      this.toggle(true);
      const cancel = new Button(this.scene, GAME_W - 34, GAME_H - BAR_H - 34, '', () => this.finishPresent(null), { icon: 'icon_adios', w: 52, h: 44, fill: COLORS.cream });
      cancel.setName('cancel');
      this.add(cancel);
      this.pin();
    });
  }

  private finishPresent(id: string | null) {
    const cb = this.presenting;
    this.presenting = undefined;
    this.title?.destroy();
    this.title = undefined;
    (this.getByName('cancel') as Button | null)?.destroy();
    this.toggle(false);
    cb?.(id);
  }

  private inspect(id: string) {
    this.closeModal();
    const s = this.scene;
    const shade = s.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.ink, 0.75).setOrigin(0).setInteractive();
    const card = s.add.graphics();
    card.fillStyle(COLORS.ink, 1).fillRoundedRect(GAME_W / 2 - 184, 30, 368, 236, 18);
    card.fillStyle(COLORS.cream, 1).fillRoundedRect(GAME_W / 2 - 180, 34, 360, 228, 16);
    const icon = s.add.image(GAME_W / 2, 102, 'props', `item_${id}`).setScale(1);
    s.tweens.add({ targets: icon, scale: 6, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: icon, angle: { from: -10, to: 10 }, y: 98, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const name = ptext(s, GAME_W / 2, 168, t(`items.${id}.name`), { color: COLORS.pinkDark, shadow: false, origin: [0.5, 0.5] });
    const desc = ptext(s, GAME_W / 2, 204, t(`items.${id}.desc`), { color: COLORS.ink, shadow: false, origin: [0.5, 0.5], maxWidth: 330, align: 'center' });
    const buttons: Button[] = [];
    if (this.presenting) {
      buttons.push(new Button(s, GAME_W / 2 - 80, 296, t('ui.present'), () => this.finishPresent(id), { icon: 'icon_acusar', fill: COLORS.gold }));
      buttons.push(new Button(s, GAME_W / 2 + 100, 296, t('ui.close'), () => this.closeModal(), { fill: COLORS.lilac }));
    } else buttons.push(new Button(s, GAME_W / 2, 296, t('ui.close'), () => this.closeModal(), { fill: COLORS.lilac }));
    this.modal = s.add.container(0, 0, [shade, card, icon, name, desc, ...buttons]).setDepth(9600);
    pinToScreen(this.modal);
    this.modal.setAlpha(0);
    s.tweens.add({ targets: this.modal, alpha: 1, duration: 150 });
  }

  private closeModal() {
    this.modal?.destroy();
    this.modal = undefined;
  }
}

import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import type { Bubble, Choice } from '../systems/dialogue/types';
import { SpeechBubble } from './SpeechBubble';
import { pinToScreen } from './pin';
import { ptext } from './text';

export const NAMES: Record<string, string> = {
  pulguita: 'Pulguita',
  lumi: 'Lumi',
  puntadas: 'Puntadas',
  bruno: 'Chef Bruno',
  nora: 'Nora',
  teo: 'Teo',
  narrador: '',
};
const LEFT = new Set(['pulguita', 'lumi']);
const CHARS_PER_SEC = 42;
const PANEL_Y = 250;
const PANEL_H = 104;

/**
 * Caja de diálogo con retrato animado (habla y parpadea), efecto máquina de escribir con "voz" de bips,
 * tocar para completar o avanzar, y fichas grandes de respuesta con ícono.
 */
export class DialogueBox extends Phaser.GameObjects.Container {
  static readonly OPENED = 'dialogue-opened';
  static readonly CLOSED = 'dialogue-closed';
  private panel: Phaser.GameObjects.Graphics;
  private portrait: Phaser.GameObjects.Image;
  private frameG: Phaser.GameObjects.Graphics;
  private nameTag: Phaser.GameObjects.Container;
  private nameText: Phaser.GameObjects.BitmapText;
  private bodyText: Phaser.GameObjects.BitmapText;
  private arrow: Phaser.GameObjects.BitmapText;
  private blocker: Phaser.GameObjects.Zone;
  private chips: Phaser.GameObjects.Container[] = [];
  private full = '';
  private shown = 0;
  private typing = false;
  private cur?: Bubble;
  private onAdvance?: () => void;
  private mouthT = 0;
  private blinkT = 2000;
  private blinking = 0;
  private acc = 0;
  private readyAt = 0;
  /** La caja está abierta (no se usa `active`, que es de Phaser y controla la actualización del objeto). */
  showing = false;
  /** Momento en que se pueden tocar las fichas (evita que el toque que salta el texto elija una sin querer). */
  private chipsReadyAt = 0;
  /** El toque empezó sobre la caja: solo así avanza al soltar. */
  private pressed = false;
  private readonly onUpdate = (_t: number, dt: number) => this.tick(dt);

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    this.setDepth(9500).setVisible(false);
    this.blocker = scene.add.zone(0, 0, GAME_W, GAME_H).setOrigin(0).setInteractive();
    // Se avanza al SOLTAR, y solo si el toque empezó aquí: así el mismo toque no atraviesa la caja y no
    // activa lo que haya debajo (la pestaña del inventario, el piso).
    this.blocker.on('pointerdown', () => (this.pressed = true));
    this.blocker.on('pointerup', () => {
      if (this.pressed) this.tap();
      this.pressed = false;
    });
    this.blocker.on('pointerout', () => (this.pressed = false));
    // En computador también se avanza con Espacio o Enter.
    const key = () => {
      if (!this.chips.length) this.tap();
    };
    scene.input.keyboard?.on('keydown-SPACE', key);
    scene.input.keyboard?.on('keydown-ENTER', key);
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.input.keyboard?.off('keydown-SPACE', key);
      scene.input.keyboard?.off('keydown-ENTER', key);
    });
    this.panel = scene.add.graphics();
    this.frameG = scene.add.graphics();
    this.portrait = scene.add.image(0, 0, 'portraits', 'pulguita/neutral_0').setOrigin(0);
    this.nameText = ptext(scene, 0, 0, '', { color: COLORS.ink, shadow: false, origin: [0.5, 0.5] });
    const tagBg = scene.add.graphics();
    this.nameTag = scene.add.container(0, 0, [tagBg, this.nameText]);
    this.bodyText = ptext(scene, 0, 0, '', { maxWidth: 480 });
    this.arrow = ptext(scene, 0, 0, '>', { color: COLORS.gold }).setAngle(90);
    this.add([this.blocker, this.panel, this.frameG, this.portrait, this.nameTag, this.bodyText, this.arrow]);
    scene.add.existing(this);
    pinToScreen(this);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate));
  }

  private layout(who: string) {
    const left = LEFT.has(who);
    const hasPortrait = who !== 'narrador';
    const g = this.panel;
    g.clear();
    // Franja opaca de borde a borde: sin ella, lo que hay en el piso (la alfombra rosa y dorada) se asoma por
    // los lados de la caja y parece un aviso escondido detrás.
    g.fillStyle(COLORS.night, 0.35).fillRect(0, PANEL_Y - 14, GAME_W, 6);
    g.fillStyle(COLORS.night, 0.7).fillRect(0, PANEL_Y - 8, GAME_W, 6);
    g.fillStyle(COLORS.night, 1).fillRect(0, PANEL_Y - 2, GAME_W, GAME_H - PANEL_Y + 2);
    g.fillStyle(COLORS.ink, 0.6).fillRoundedRect(10, PANEL_Y + 4, GAME_W - 16, PANEL_H, 14);
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(6, PANEL_Y - 2, GAME_W - 12, PANEL_H + 4, 16);
    g.fillStyle(0x3a2260, 1).fillRoundedRect(9, PANEL_Y + 1, GAME_W - 18, PANEL_H - 2, 13);
    g.lineStyle(2, COLORS.pink, 1).strokeRoundedRect(12, PANEL_Y + 4, GAME_W - 24, PANEL_H - 8, 11);
    const px = left ? 18 : GAME_W - 18 - 96;
    this.portrait.setPosition(px, PANEL_Y - 18).setVisible(hasPortrait);
    this.frameG.clear();
    if (hasPortrait) {
      this.frameG.fillStyle(COLORS.ink, 1).fillRoundedRect(px - 4, PANEL_Y - 22, 104, 104, 10);
      this.frameG.fillStyle(left ? 0xead6f7 : 0xffe1ef, 1).fillRoundedRect(px - 1, PANEL_Y - 19, 98, 98, 8);
    }
    const textX = !hasPortrait ? 30 : left ? 130 : 30;
    this.bodyText.setPosition(textX, PANEL_Y + 18);
    this.bodyText.setMaxWidth(hasPortrait ? 470 : 570);
    const name = NAMES[who] ?? who;
    this.nameText.setText(name);
    const tw = name.length * 12 + 24;
    const tagBg = this.nameTag.list[0] as Phaser.GameObjects.Graphics;
    tagBg.clear();
    if (name) {
      tagBg.fillStyle(COLORS.ink, 1).fillRoundedRect(-tw / 2 - 2, -14, tw + 4, 28, 10);
      tagBg.fillStyle(left ? COLORS.lilac : COLORS.pink, 1).fillRoundedRect(-tw / 2, -12, tw, 24, 8);
    }
    this.nameTag.setPosition(left ? textX + tw / 2 : GAME_W - 130 - tw / 2, PANEL_Y - 2).setVisible(!!name);
    this.arrow.setPosition(left || !hasPortrait ? GAME_W - 34 : GAME_W - 140, PANEL_Y + PANEL_H - 24);
  }

  /** Reproduce las burbujas en orden; resuelve al tocar después de la última. */
  async play(bubbles: Bubble[], autoLast = false): Promise<void> {
    if (!bubbles.length) return;
    this.open();
    for (let i = 0; i < bubbles.length; i++) await this.say(bubbles[i], autoLast && i === bubbles.length - 1);
  }

  open() {
    if (this.showing) return;
    this.showing = true;
    this.pressed = false;
    // Si venía cerrándose, se cancela ese cierre para que no la oculte después de abrirla.
    this.scene.tweens.killTweensOf(this);
    this.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 120 });
    // Lo que flota sobre el mundo (burbujas de Lumi) quedaría escondido detrás de la caja: se retira.
    for (const o of [...this.scene.children.list]) if (o instanceof SpeechBubble) o.dismiss();
    this.emit(DialogueBox.OPENED);
  }

  close() {
    const was = this.showing;
    this.showing = false;
    if (was) this.emit(DialogueBox.CLOSED);
    this.pressed = false;
    this.clearChips();
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      duration: 120,
      onComplete: () => {
        if (!this.showing) this.setVisible(false);
      },
    });
  }

  private autoResolve = false;

  /** Muestra una burbuja. Con auto=true resuelve al terminar de escribir (para mostrar opciones debajo). */
  private say(b: Bubble, auto = false): Promise<void> {
    return new Promise((resolve) => {
      this.cur = b;
      this.layout(b.who);
      // Se calcula el ajuste de línea con el texto completo para que las palabras no salten mientras se escriben.
      this.bodyText.setText(b.text);
      this.full = this.bodyText.getTextBounds(false).wrappedText || b.text;
      this.bodyText.setMaxWidth(0);
      this.shown = 0;
      this.acc = 0;
      this.typing = true;
      this.bodyText.setText('');
      this.arrow.setVisible(false);
      this.setPortrait(0);
      this.readyAt = this.scene.time.now + 120;
      this.onAdvance = resolve;
      this.autoResolve = auto;
    });
  }

  private setPortrait(mouth: number | 'blink') {
    if (!this.cur || this.cur.who === 'narrador') return;
    const frame = `${this.cur.who}/${this.cur.face}_${mouth}`;
    if (this.scene.textures.get('portraits').has(frame)) this.portrait.setFrame(frame);
  }

  private tap() {
    if (!this.showing || this.scene.time.now < this.readyAt) return;
    if (this.chips.length) return;
    if (this.typing) {
      this.shown = this.full.length;
      this.bodyText.setText(this.full);
      this.finishTyping();
      return;
    }
    const cb = this.onAdvance;
    this.onAdvance = undefined;
    audio.click();
    cb?.();
  }

  private finishTyping() {
    this.typing = false;
    this.setPortrait(0);
    this.readyAt = this.scene.time.now + 120;
    if (this.autoResolve) {
      this.autoResolve = false;
      const cb = this.onAdvance;
      this.onAdvance = undefined;
      cb?.();
      return;
    }
    this.arrow.setVisible(true);
  }

  private tick(dt: number) {
    if (!this.showing) return;
    if (this.typing) {
      this.acc += (dt / 1000) * CHARS_PER_SEC;
      while (this.acc >= 1 && this.shown < this.full.length) {
        this.acc -= 1;
        this.shown++;
        const ch = this.full[this.shown - 1];
        if (this.shown % 2 === 1 && /[\p{L}\d]/u.test(ch)) audio.blip(this.cur?.who);
      }
      this.bodyText.setText(this.full.slice(0, this.shown));
      this.mouthT += dt;
      const seq = [1, 2, 1, 0];
      this.setPortrait(seq[Math.floor(this.mouthT / 90) % seq.length]);
      if (this.shown >= this.full.length) this.finishTyping();
    } else {
      this.blinkT -= dt;
      if (this.blinking > 0) {
        this.blinking -= dt;
        if (this.blinking <= 0) this.setPortrait(0);
      } else if (this.blinkT <= 0) {
        this.blinkT = Phaser.Math.Between(1800, 4200);
        this.blinking = 120;
        this.setPortrait('blink');
      }
      this.arrow.setY(PANEL_Y + PANEL_H - 24 + (Math.floor(this.scene.time.now / 300) % 2) * 2);
    }
  }

  /** Muestra las fichas de respuesta (2 columnas) y resuelve con la elegida. */
  choose(choices: Choice[]): Promise<Choice> {
    this.open();
    this.arrow.setVisible(false);
    return new Promise((resolve) => {
      this.clearChips();
      this.chipsReadyAt = this.scene.time.now + 300;
      const colW = 300;
      const rows = Math.ceil(choices.length / 2);
      choices.forEach((c, i) => {
        const col = choices.length === 1 ? 0.5 : i % 2;
        const row = Math.floor(i / 2);
        const x = choices.length === 1 ? GAME_W / 2 : GAME_W / 2 + (col === 0 ? -colW / 2 - 6 : colW / 2 + 6);
        const y = PANEL_Y - 40 - (rows - 1 - row) * 56;
        const chip = this.makeChip(x, y, colW, c, () => {
          audio.tap();
          this.clearChips();
          resolve(c);
        });
        chip.setScale(0.6).setAlpha(0);
        this.scene.tweens.add({ targets: chip, scale: 1, alpha: 1, duration: 160, delay: i * 50, ease: 'Back.easeOut' });
        this.chips.push(chip);
        this.add(chip);
        pinToScreen(chip);
      });
    });
  }

  private makeChip(x: number, y: number, w: number, c: Choice, onTap: () => void) {
    const h = 48;
    const g = this.scene.add.graphics();
    const fill = c.icon === 'acusar' ? COLORS.gold : COLORS.cream;
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 14);
    g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
    g.fillStyle(COLORS.pink, 1).fillRoundedRect(-w / 2 + 6, -h / 2 + 6, 36, 36, 9);
    const icon = this.scene.add.image(-w / 2 + 24, 0, 'props', `icon_${c.icon ?? 'pregunta'}`).setScale(2);
    const label = ptext(this.scene, -w / 2 + 52, 0, c.label, { color: COLORS.ink, shadow: false, origin: [0, 0.5] });
    const chip = this.scene.add.container(x, y, [g, icon, label]).setSize(w, h).setInteractive({ useHandCursor: true });
    let down = false;
    chip.on('pointerdown', () => {
      if (this.scene.time.now < this.chipsReadyAt) return;
      down = true;
      chip.setScale(0.94);
    });
    chip.on('pointerout', () => {
      down = false;
      chip.setScale(1);
    });
    chip.on('pointerup', () => {
      if (!down) return;
      down = false;
      onTap();
    });
    return chip;
  }

  private clearChips() {
    for (const c of this.chips) c.destroy();
    this.chips = [];
  }
}

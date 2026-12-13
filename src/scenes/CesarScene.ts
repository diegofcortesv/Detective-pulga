import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { ALPHABET, decode, encode, mod } from '../systems/cipher';
import { generateInRange, type Problem } from '../systems/math/generators';
import { makeRng } from '../systems/math/rng';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { goTo, sparkle, squash } from '../ui/fx';
import { ptext } from '../ui/text';

const N = ALPHABET.length;
const STEP = 360 / N;
const CX = 156;
const CY = 176;
const R_OUT = 104;
const R_IN = 72;

interface Round {
  message: string;
  key: number;
  expr: string;
  fromPostit: boolean;
  problem?: Problem;
}

/**
 * Terminal del hotel: rueda César. La rueda exterior es el alfabeto normal; la interior gira. La clave sale de
 * una cuenta (24 ÷ 8 del post-it, y luego una división adaptada al nivel de la jugadora). Debajo del mensaje
 * cifrado se ve en vivo lo que se lee con la clave actual, así la niña comprueba sola si tiene sentido.
 */
export class CesarScene extends Phaser.Scene {
  private shift = 0;
  private inner!: Phaser.GameObjects.Container;
  private shiftLabel!: Phaser.GameObjects.BitmapText;
  private cipherRow!: Phaser.GameObjects.Container;
  private plainRow!: Phaser.GameObjects.Container;
  private feedback!: Phaser.GameObjects.BitmapText;
  private side!: Phaser.GameObjects.Container;
  private rounds: Round[] = [];
  private roundIdx = 0;
  private fails = 0;
  /** La fila descifrada solo se muestra al pulsar Descifrar: así la clave sale de la cuenta y no de probar al azar. */
  private revealed = false;
  private startedAt = 0;
  private dragAngle: number | null = null;
  private dragAcc = 0;
  private done = false;
  private crystals!: CrystalCounter;
  private hintBox?: Phaser.GameObjects.Container;

  constructor() {
    super('Cesar');
  }

  create() {
    this.shift = 0;
    this.roundIdx = 0;
    this.done = false;
    this.cameras.main.fadeIn(250, 16, 36, 30);
    audio.playMusic('terminal');
    const rng = makeRng();
    const level = state().math.level('division');
    const p2 = generateInRange(rng, 'division', level, 2, 9);
    this.rounds = [
      { message: 'HOLA DETECTIVE', key: 3, expr: '24 ÷ 8', fromPostit: true },
      { message: 'TE ESPERO ESTA NOCHE', key: p2.answer, expr: p2.expr, fromPostit: false, problem: p2 },
    ];

    this.drawFrame();
    this.buildWheel();
    this.side = this.add.container(0, 0);
    this.cipherRow = this.add.container(0, 0);
    this.plainRow = this.add.container(0, 0);
    this.feedback = ptext(this, 466, 240, '', { color: COLORS.gold, origin: [0.5, 0.5], maxWidth: 320, align: 'center' });

    new Button(this, CX - 64, 330, '<', () => this.turn(-1), { w: 64, fill: COLORS.lilac, scale: 3 });
    new Button(this, CX + 64, 330, '>', () => this.turn(1), { w: 64, fill: COLORS.lilac, scale: 3 });
    new Button(this, 466, 300, t('cesar.decode'), () => this.check(), { fill: COLORS.pink, w: 200 });
    new Button(this, GAME_W - 40, 34, '', () => this.exit(), { icon: 'icon_adios', w: 52, fill: COLORS.cream });
    this.crystals = new CrystalCounter(this, 18, 14);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (Phaser.Math.Distance.Between(p.worldX, p.worldY, CX, CY) < R_OUT + 14) {
        this.dragAngle = Phaser.Math.Angle.Between(CX, CY, p.worldX, p.worldY);
        this.dragAcc = 0;
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragAngle === null || !p.isDown) return;
      const a = Phaser.Math.Angle.Between(CX, CY, p.worldX, p.worldY);
      this.dragAcc += Phaser.Math.RadToDeg(Phaser.Math.Angle.Wrap(a - this.dragAngle));
      this.dragAngle = a;
      // Girar la rueda interior hacia la derecha avanza la clave.
      while (this.dragAcc <= -STEP) {
        this.dragAcc += STEP;
        this.turn(1);
      }
      while (this.dragAcc >= STEP) {
        this.dragAcc -= STEP;
        this.turn(-1);
      }
    });
    this.input.on('pointerup', () => (this.dragAngle = null));

    this.startRound();
  }

  private drawFrame() {
    const g = this.add.graphics();
    g.fillStyle(COLORS.night, 1).fillRect(0, 0, GAME_W, GAME_H);
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(4, 4, GAME_W - 8, GAME_H - 8, 22);
    g.fillStyle(0xcf4a92, 1).fillRoundedRect(8, 8, GAME_W - 16, GAME_H - 16, 20);
    g.fillStyle(0x0f2a2a, 1).fillRoundedRect(16, 16, GAME_W - 32, GAME_H - 32, 16);
    for (let y = 18; y < GAME_H - 18; y += 3) g.fillStyle(0x000000, 0.18).fillRect(16, y, GAME_W - 32, 1);
    ptext(this, 466, 32, t('cesar.title'), { color: COLORS.mint, origin: [0.5, 0.5] });
  }

  private buildWheel() {
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 1).fillCircle(CX, CY, R_OUT + 16);
    g.fillStyle(0xffd1e8, 1).fillCircle(CX, CY, R_OUT + 13);
    g.lineStyle(2, COLORS.pinkDark, 1).strokeCircle(CX, CY, R_IN + 16);
    for (let i = 0; i < N; i++) {
      const a = Phaser.Math.DegToRad(-90 + i * STEP);
      ptext(this, CX + Math.cos(a) * R_OUT, CY + Math.sin(a) * R_OUT, ALPHABET[i], { color: COLORS.ink, shadow: false, origin: [0.5, 0.5] }).setRotation(a + Math.PI / 2);
    }
    // ventana que marca la letra de arriba en las dos ruedas
    const win = this.add.graphics().setDepth(5);
    win.lineStyle(3, COLORS.gold, 1).strokeRoundedRect(CX - 13, CY - R_OUT - 16, 26, R_OUT - R_IN + 34, 8);
    win.fillStyle(COLORS.gold, 1).fillTriangle(CX - 8, CY - R_OUT - 26, CX + 8, CY - R_OUT - 26, CX, CY - R_OUT - 17);

    const disc = this.add.graphics();
    disc.fillStyle(COLORS.ink, 1).fillCircle(0, 0, R_IN + 14);
    disc.fillStyle(0xb9a2f4, 1).fillCircle(0, 0, R_IN + 12);
    disc.fillStyle(0x8f74d6, 1).fillCircle(0, 0, R_IN - 16);
    for (let i = 0; i < N; i++) {
      const a = Phaser.Math.DegToRad(-90 + i * STEP);
      disc.lineStyle(1, 0x6a4fb0, 0.6).lineBetween(Math.cos(a + Phaser.Math.DegToRad(STEP / 2)) * (R_IN - 14), Math.sin(a + Phaser.Math.DegToRad(STEP / 2)) * (R_IN - 14), Math.cos(a + Phaser.Math.DegToRad(STEP / 2)) * (R_IN + 12), Math.sin(a + Phaser.Math.DegToRad(STEP / 2)) * (R_IN + 12));
    }
    const letters = ALPHABET.split('').map((ch, i) => {
      const a = Phaser.Math.DegToRad(-90 + i * STEP);
      return ptext(this, Math.cos(a) * R_IN, Math.sin(a) * R_IN, ch, { color: COLORS.night, shadow: false, origin: [0.5, 0.5] }).setRotation(a + Math.PI / 2);
    });
    this.inner = this.add.container(CX, CY, [disc, ...letters]);
    const hub = this.add.graphics();
    hub.fillStyle(COLORS.ink, 1).fillCircle(CX, CY, 34);
    hub.fillStyle(COLORS.pink, 1).fillCircle(CX, CY, 31);
    this.shiftLabel = ptext(this, CX, CY, '0', { scale: 4, color: COLORS.cream, origin: [0.5, 0.5] });
  }

  private get round() {
    return this.rounds[this.roundIdx];
  }

  private startRound() {
    this.fails = 0;
    this.startedAt = this.time.now;
    this.hintBox?.destroy();
    this.feedback.setText('');
    const r = this.round;
    this.side.removeAll(true);
    this.side.add(ptext(this, 466, 58, t('cesar.round', { n: this.roundIdx + 1 }), { color: COLORS.pinkSoft, origin: [0.5, 0.5] }));
    this.side.add(ptext(this, 466, 84, r.fromPostit ? t('cesar.keyPostit') : t('cesar.keyOp'), { color: COLORS.mint, origin: [0.5, 0.5] }));
    const card = this.add.graphics();
    card.fillStyle(r.fromPostit ? 0xffe66a : 0xffd1e8, 1).fillRoundedRect(376, 98, 180, 40, 6);
    card.fillStyle(0x000000, 0.15).fillRect(376, 132, 180, 6);
    this.side.add(card);
    this.side.add(ptext(this, 466, 118, `${r.expr} = ?`, { scale: 3, color: COLORS.ink, shadow: false, origin: [0.5, 0.5] }));
    this.revealed = false;
    this.feedback.setText(t('cesar.howto'));
    this.renderRows();
  }

  private renderRows() {
    const r = this.round;
    const cipher = encode(r.message, r.key);
    const plain = decode(cipher, this.shift);
    const tile = 15;
    const x0 = 466 - (cipher.length * tile) / 2 + tile / 2;
    this.cipherRow.removeAll(true);
    this.plainRow.removeAll(true);
    [...cipher].forEach((ch, i) => {
      const x = x0 + i * tile;
      if (ch === ' ') return;
      const g = this.add.graphics();
      g.fillStyle(0x1e4a44, 1).fillRoundedRect(x - 7, 154, 14, 26, 3);
      this.cipherRow.add([g, ptext(this, x, 167, ch, { color: COLORS.mint, origin: [0.5, 0.5] })]);
      const ok = ch !== ' ' && plain[i] === r.message[i];
      const g2 = this.add.graphics();
      g2.fillStyle(0x2a1840, 1).fillRoundedRect(x - 7, 190, 14, 26, 3);
      const shown = this.revealed ? plain[i] : '?';
      this.plainRow.add([g2, ptext(this, x, 203, shown, { color: this.revealed && ok ? COLORS.gold : COLORS.pinkSoft, origin: [0.5, 0.5] })]);
    });
  }

  private turn(d: number) {
    if (this.done) return;
    this.shift = mod(this.shift + d);
    this.revealed = false;
    this.shiftLabel.setText(String(this.shift));
    audio.tick();
    this.tweens.killTweensOf(this.inner);
    // Interior girado para que bajo la letra exterior i quede la letra i + clave.
    const target = -this.shift * STEP;
    let cur = this.inner.angle;
    while (target - cur > 180) cur += 360;
    while (target - cur < -180) cur -= 360;
    this.inner.setAngle(cur);
    this.tweens.add({ targets: this.inner, angle: target, duration: 120, ease: 'Sine.easeOut' });
    this.renderRows();
  }

  private check() {
    if (this.done) return;
    const r = this.round;
    const ms = this.time.now - this.startedAt;
    this.revealed = true;
    this.renderRows();
    if (this.shift === r.key) {
      if (r.problem) state().math.record('division', this.fails === 0, ms);
      state().save();
      audio.success();
      sparkle(this, 466, 200, 30);
      this.feedback.setText(t('cesar.right'));
      squash(this, this.feedback, 0.2);
      const n = state().reward(`cesar_${this.roundIdx + 1}`, this.fails === 0 ? 3 : 2);
      if (n) this.crystals.fly(n, 466, 200);
      this.done = true;
      this.time.delayedCall(1400, () => {
        if (this.roundIdx + 1 < this.rounds.length) {
          this.roundIdx++;
          this.done = false;
          this.startRound();
        } else this.finish();
      });
      return;
    }
    this.fails++;
    audio.boing();
    this.feedback.setText(t('cesar.wrong'));
    this.tweens.add({ targets: this.inner, x: CX + 4, duration: 50, yoyo: true, repeat: 2, onComplete: () => this.inner.setX(CX) });
    if (this.fails >= 2) this.showHint();
  }

  /** Ayuda visual: la división como grupos de puntos (24 ÷ 8 = 8 puntos en cada grupo, ¿cuántos grupos?). */
  private showHint() {
    if (this.hintBox) this.hintBox.destroy();
    const r = this.round;
    const [a, b] = r.expr.split(' ÷ ').map(Number);
    const groups = a / b;
    const c = this.add.container(466, 264).setDepth(20);
    const g = this.add.graphics();
    const w = Math.min(300, groups * (Math.ceil(b / 2) * 8 + 12) + 20);
    g.fillStyle(COLORS.ink, 0.9).fillRoundedRect(-w / 2, -14, w, 28, 8);
    c.add(g);
    for (let k = 0; k < groups; k++) {
      const gx = -w / 2 + 14 + k * ((w - 20) / groups);
      for (let d = 0; d < b; d++) g.fillStyle(COLORS.gold, 1).fillCircle(gx + Math.floor(d / 2) * 8, -5 + (d % 2) * 9, 3);
    }
    this.hintBox = c;
    this.feedback.setText(t('cesar.hint'));
  }

  private finish() {
    const s = state();
    s.setFlag('terminal_resuelta');
    const isNew = s.addItem('nota');
    s.reward('terminal', 5);
    audio.giggle();
    const c = this.add.container(0, 0).setDepth(100);
    const shade = this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.ink, 0.85).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(GAME_W / 2 - 200, 50, 400, 250, 18);
    g.fillStyle(0xfff4fa, 1).fillRoundedRect(GAME_W / 2 - 196, 54, 392, 242, 16);
    const portrait = this.add.image(GAME_W / 2, 120, 'portraits', 'puntadas/sospechosa_0').setScale(1);
    const msg = ptext(this, GAME_W / 2, 196, `${this.rounds[0].message}.\n${this.rounds[1].message}.`, { color: COLORS.pinkDark, shadow: false, origin: [0.5, 0.5], align: 'center' });
    const lbl = ptext(this, GAME_W / 2, 236, isNew ? t('ui.newItem') : t('items.nota.name'), { color: COLORS.ink, shadow: false, origin: [0.5, 0.5] });
    const item = this.add.image(GAME_W / 2 - 110, 236, 'props', 'item_nota').setScale(2.5);
    c.add([shade, g, portrait, msg, lbl, item]);
    this.time.addEvent({ delay: 220, repeat: 8, callback: () => portrait.setFrame(portrait.frame.name.endsWith('_1') ? 'puntadas/feliz_2' : 'puntadas/feliz_1') });
    c.add(new Button(this, GAME_W / 2, 330, t('ui.continue'), () => goTo(this, 'Reception'), { fill: COLORS.pink, depth: 101 }));
  }

  private exit() {
    goTo(this, 'Reception');
  }
}

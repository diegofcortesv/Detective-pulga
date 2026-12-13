import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { cmp, eq, fmt, type Frac, generatePotion, pour, type PotionRecipe, toEighths, ZERO } from '../systems/math/fractions';
import { makeRng } from '../systems/math/rng';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { goTo, sparkle, squash } from '../ui/fx';
import { ptext } from '../ui/text';

// Probeta: 8 rayas de 1/8. Alto interior fijo para que cada octavo mida lo mismo.
const TUBE_X = 190;
const TUBE_BOTTOM = 318;
const TUBE_H = 240;
const TUBE_W = 74;
const EIGHTH_H = TUBE_H / 8;
const ROUND_COLORS = [
  { fill: 0xff6fb5, light: 0xffb3da },
  { fill: 0x43c6b0, light: 0x9ff0e0 },
  { fill: 0xffc93a, light: 0xfff0a0 },
];
const ROUNDS = 3;

interface Cup {
  frac: Frac;
  home: { x: number; y: number };
  c: Phaser.GameObjects.Container;
}

/**
 * Mesa de pociones: tazas de 1/2, 1/4 y 1/8 que se arrastran a una probeta graduada hasta llegar a la marca.
 * Arriba se ve la suma (1/2 + 1/4 = 3/4). Si se pasa de la probeta llena, burbujea y explota en chispas
 * rosadas y se empieza de nuevo. Tras dos intentos fallidos aparecen los octavos escritos junto a las rayas.
 */
export class PotionScene extends Phaser.Scene {
  private recipe!: PotionRecipe;
  private level: Frac = ZERO;
  private poured: Frac[] = [];
  private roundIdx = 0;
  private fails = 0;
  private startedAt = 0;
  private busy = false;
  private liquid!: Phaser.GameObjects.Graphics;
  private shown = 0;
  private marks!: Phaser.GameObjects.Container;
  private sumText!: Phaser.GameObjects.BitmapText;
  private feedback!: Phaser.GameObjects.BitmapText;
  private side!: Phaser.GameObjects.Container;
  private cups: Cup[] = [];
  private crystals!: CrystalCounter;
  private doorLights: Phaser.GameObjects.Arc[] = [];
  private hinted = false;

  constructor() {
    super('Potion');
  }

  create() {
    this.roundIdx = 0;
    this.busy = false;
    this.cups = [];
    this.doorLights = [];
    this.cameras.main.fadeIn(250, 27, 16, 48);
    audio.playMusic('terminal');

    this.drawTable();
    this.liquid = this.add.graphics().setDepth(2);
    this.drawTube();
    this.marks = this.add.container(0, 0).setDepth(4);
    this.side = this.add.container(0, 0);
    this.sumText = ptext(this, 448, 112, '', { scale: 2, color: COLORS.cream, origin: [0.5, 0.5] });
    this.feedback = ptext(this, 448, 152, '', { color: COLORS.gold, origin: [0.5, 0.5], maxWidth: 300, align: 'center' });

    new Button(this, 386, 322, t('potion.empty'), () => this.empty(), { fill: COLORS.lilac, w: 118 });
    new Button(this, 516, 322, t('potion.check'), () => this.check(), { fill: COLORS.pink, w: 118 });
    new Button(this, GAME_W - 40, 34, '', () => goTo(this, 'Lab'), { icon: 'icon_adios', w: 52, fill: COLORS.cream });
    this.crystals = new CrystalCounter(this, 18, 14);

    for (let i = 0; i < ROUNDS; i++) {
      const done = state().flag(`pocion_${i + 1}`);
      this.doorLights.push(this.add.circle(488 + i * 28, 34, 9, done ? ROUND_COLORS[i].fill : 0x3a2a58).setStrokeStyle(2, COLORS.ink));
    }
    while (this.roundIdx < ROUNDS && state().flag(`pocion_${this.roundIdx + 1}`)) this.roundIdx++;
    if (this.roundIdx >= ROUNDS) {
      this.finish();
      return;
    }
    this.startRound();
  }

  // ---------- Dibujo ----------

  private drawTable() {
    const g = this.add.graphics();
    g.fillStyle(0x3b2d63, 1).fillRect(0, 0, GAME_W, GAME_H);
    for (let y = 0; y < 250; y += 24) g.fillStyle(y % 48 ? 0x40326b : 0x372a5c, 1).fillRect(0, y, GAME_W, 24);
    g.fillStyle(0x7a4a3a, 1).fillRect(0, 262, GAME_W, GAME_H - 262);
    g.fillStyle(0x9a6048, 1).fillRect(0, 262, GAME_W, 8);
    g.fillStyle(0x5a3428, 1).fillRect(0, 270, GAME_W, 3);
    this.add.image(34, 262, 'interiors', 'frasco_b').setScale(2).setOrigin(0.5, 1);
  }

  private drawTube() {
    const g = this.add.graphics().setDepth(3);
    const x0 = TUBE_X - TUBE_W / 2;
    const top = TUBE_BOTTOM - TUBE_H;
    // vidrio
    g.lineStyle(4, COLORS.ink, 1).strokeRoundedRect(x0 - 4, top - 18, TUBE_W + 8, TUBE_H + 22, { tl: 4, tr: 4, bl: 18, br: 18 });
    g.lineStyle(2, 0xffffff, 0.5).strokeRoundedRect(x0 - 1, top - 15, TUBE_W + 2, TUBE_H + 16, { tl: 3, tr: 3, bl: 16, br: 16 });
    g.fillStyle(0xffffff, 0.08).fillRect(x0, top - 14, TUBE_W, TUBE_H + 14);
    g.fillStyle(0xffffff, 0.35).fillRect(x0 + 8, top, 5, TUBE_H - 20);
    // rayas: cada octavo, más largas en cuartos y medios
    for (let i = 1; i <= 8; i++) {
      const y = TUBE_BOTTOM - i * EIGHTH_H;
      const len = i % 4 === 0 ? 26 : i % 2 === 0 ? 18 : 10;
      g.lineStyle(2, COLORS.cream, 0.9).lineBetween(x0 + TUBE_W - len, y, x0 + TUBE_W, y);
    }
    // fondo de la base
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(x0 - 16, TUBE_BOTTOM + 2, TUBE_W + 32, 12, 4);
  }

  private paintLiquid(eighths: number) {
    const col = ROUND_COLORS[this.roundIdx % ROUND_COLORS.length];
    const x0 = TUBE_X - TUBE_W / 2;
    const h = Math.min(eighths, 8.6) * EIGHTH_H;
    const g = this.liquid.clear();
    if (h <= 0) return;
    g.fillStyle(col.fill, 0.92).fillRoundedRect(x0, TUBE_BOTTOM - h, TUBE_W, h, { tl: 0, tr: 0, bl: 14, br: 14 });
    g.fillStyle(col.light, 1).fillRect(x0, TUBE_BOTTOM - h, TUBE_W, 4);
  }

  private setShown(v: number) {
    this.shown = v;
    this.paintLiquid(v);
  }

  /** Marca de la meta (dorada, con la fracción) y, con la pista, los octavos escritos junto a cada raya. */
  private drawMarks() {
    this.marks.removeAll(true);
    const x0 = TUBE_X - TUBE_W / 2;
    const ty = TUBE_BOTTOM - toEighths(this.recipe.target) * EIGHTH_H;
    const g = this.add.graphics();
    g.lineStyle(3, COLORS.gold, 1).lineBetween(x0 - 14, ty, x0 + TUBE_W + 6, ty);
    g.fillStyle(COLORS.gold, 1).fillTriangle(x0 - 26, ty - 8, x0 - 26, ty + 8, x0 - 14, ty);
    this.marks.add(g);
    this.marks.add(ptext(this, x0 - 32, ty, fmt(this.recipe.target), { color: COLORS.gold, origin: [1, 0.5] }));
    if (this.hinted) {
      for (let i = 1; i <= 8; i++) {
        const y = TUBE_BOTTOM - i * EIGHTH_H;
        this.marks.add(ptext(this, x0 + TUBE_W + 8, y, `${i}/8`, { color: i === toEighths(this.recipe.target) ? COLORS.gold : COLORS.pinkSoft, origin: [0, 0.5] }));
      }
      this.marks.add(this.fractionBar(448, 186));
    }
  }

  /** Barra de fracción: 8 casillas, la meta en dorado y las tazas disponibles como barras debajo. */
  private fractionBar(cx: number, y: number) {
    const cell = 30;
    const x0 = cx - cell * 4;
    const goal = toEighths(this.recipe.target);
    const g = this.add.graphics();
    for (let i = 0; i < 8; i++) {
      g.fillStyle(i < goal ? COLORS.gold : 0x2a1f4a, 1).fillRect(x0 + i * cell, y - 8, cell - 2, 16);
      g.lineStyle(2, COLORS.ink, 1).strokeRect(x0 + i * cell, y - 8, cell - 2, 16);
    }
    // marcas de medios y cuartos sobre la barra
    g.lineStyle(3, COLORS.cream, 1).lineBetween(x0 + 4 * cell - 1, y - 12, x0 + 4 * cell - 1, y + 12);
    g.lineStyle(2, COLORS.cream, 0.7).lineBetween(x0 + 2 * cell - 1, y - 10, x0 + 2 * cell - 1, y + 10).lineBetween(x0 + 6 * cell - 1, y - 10, x0 + 6 * cell - 1, y + 10);
    return g;
  }

  // ---------- Rondas ----------

  private startRound() {
    const level = state().math.level('fracciones');
    const prev = this.recipe?.target;
    this.recipe = generatePotion(makeRng(), level, prev);
    this.fails = 0;
    this.hinted = false;
    this.startedAt = this.time.now;
    this.resetTube(false);
    this.drawMarks();
    this.side.removeAll(true);
    this.side.add(ptext(this, 370, 34, t('potion.round', { n: this.roundIdx + 1 }), { color: COLORS.pinkSoft, origin: [0.5, 0.5] }));
    this.side.add(ptext(this, 448, 76, t('potion.goal', { f: fmt(this.recipe.target) }), { color: COLORS.cream, origin: [0.5, 0.5] }));
    this.feedback.setText(t('potion.howto'));
    this.buildCups();
  }

  private buildCups() {
    for (const c of this.cups) c.c.destroy();
    this.cups = [];
    const n = this.recipe.cups.length;
    this.recipe.cups.forEach((frac, i) => {
      const x = 448 + (i - (n - 1) / 2) * 92;
      const h = 26 + toEighths(frac) * 6;
      const y = 258 - h / 2;
      const c = this.add.container(x, y).setDepth(10);
      const g = this.add.graphics();
      // taza medidora centrada en el contenedor; alto proporcional a la fracción (1/2 más alta que 1/8)
      const top = -h / 2;
      g.fillStyle(COLORS.ink, 1).fillRoundedRect(-27, top - 3, 54, h + 6, 8);
      g.fillStyle(0xe8dcf6, 1).fillRoundedRect(-24, top, 48, h, 6);
      g.fillStyle(ROUND_COLORS[this.roundIdx].fill, 1).fillRoundedRect(-22, top + 8, 44, h - 10, 5);
      g.fillStyle(COLORS.ink, 1).fillRoundedRect(22, top + 6, 12, 6, 2).fillRoundedRect(28, top + 6, 6, h - 14, 2);
      const lbl = ptext(this, 0, 3, fmt(frac), { scale: 2, color: COLORS.ink, shadow: false, origin: [0.5, 0.5] });
      c.add([g, lbl]);
      // el área táctil es el tamaño del contenedor, centrada en él (mínimo 72 px aunque la taza sea baja)
      c.setSize(80, Math.max(72, h + 16));
      c.setInteractive({ draggable: true, useHandCursor: true });
      const cup: Cup = { frac, home: { x, y }, c };
      c.on('dragstart', () => {
        if (this.busy) return;
        audio.tap();
        c.setScale(1.08);
      });
      c.on('drag', (_p: Phaser.Input.Pointer, dx: number, dy: number) => {
        if (this.busy) return;
        c.setPosition(dx, dy);
      });
      c.on('dragend', () => {
        c.setScale(1);
        if (this.busy) return;
        if (Math.abs(c.x - TUBE_X) < 90 && c.y < TUBE_BOTTOM + 20) this.pourCup(cup);
        else this.tweens.add({ targets: c, x, y, duration: 160, ease: 'Back.easeOut' });
      });
      this.cups.push(cup);
    });
  }

  private pourCup(cup: Cup) {
    this.busy = true;
    const c = cup.c;
    const top = TUBE_BOTTOM - TUBE_H;
    const res = pour(this.level, cup.frac);
    this.tweens.add({
      targets: c,
      x: TUBE_X + 50,
      y: top - 4,
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: c, angle: -95, duration: 200 });
        audio.noise(0.35, 0.05, 900);
        const stream = this.add.rectangle(TUBE_X + 4, top - 10, 8, 0, ROUND_COLORS[this.roundIdx].fill).setOrigin(0.5, 0).setDepth(1);
        this.tweens.add({ targets: stream, height: TUBE_BOTTOM - top + 10 - this.shown * EIGHTH_H, duration: 160 });
        const from = this.shown;
        const to = toEighths(res.level);
        this.tweens.addCounter({
          from,
          to,
          duration: 380 + toEighths(cup.frac) * 30,
          delay: 140,
          onUpdate: (tw) => this.setShown(tw.getValue() ?? to),
          onComplete: () => {
            stream.destroy();
            this.tweens.add({ targets: c, angle: 0, x: cup.home.x, y: cup.home.y, duration: 220, ease: 'Back.easeOut' });
            this.level = res.level;
            this.poured.push(cup.frac);
            if (res.overflow) this.spill();
            else {
              this.updateSum();
              this.feedback.setText('');
              this.busy = false;
            }
          },
        });
      },
    });
  }

  private updateSum() {
    if (!this.poured.length) {
      this.sumText.setText('');
      return;
    }
    this.sumText.setText(this.poured.length === 1 ? fmt(this.level) : `${this.poured.map(fmt).join(' + ')} = ${fmt(this.level)}`);
    if (this.sumText.width > 340) this.sumText.setScale(1);
    else this.sumText.setScale(2);
  }

  /** Se rebosó: burbujas, explosión de chispas rosadas y la probeta vuelve a quedar vacía. */
  private spill() {
    const top = TUBE_BOTTOM - TUBE_H;
    audio.boing();
    this.feedback.setText(t('potion.spill'));
    for (let i = 0; i < 10; i++) {
      const b = this.add.circle(TUBE_X + Phaser.Math.Between(-30, 30), top + 10, Phaser.Math.Between(4, 9), ROUND_COLORS[this.roundIdx].light).setDepth(6).setStrokeStyle(1, COLORS.cream);
      this.tweens.add({ targets: b, y: top - Phaser.Math.Between(20, 70), alpha: 0, duration: 500 + i * 40, delay: i * 30, onComplete: () => b.destroy() });
    }
    this.time.delayedCall(420, () => {
      sparkle(this, TUBE_X, top, 36, [0xff6fb5, 0xffb3da, 0xffffff, 0xcf4a92], 160);
      audio.noise(0.4, 0.1, 400);
      this.cameras.main.shake(180, 0.008);
      this.fails++;
      this.resetTube(true);
      this.busy = false;
      if (this.fails >= 2) this.showHint();
    });
  }

  private resetTube(animated: boolean) {
    this.level = ZERO;
    this.poured = [];
    this.updateSum();
    if (animated && this.shown > 0) this.tweens.addCounter({ from: this.shown, to: 0, duration: 260, onUpdate: (tw) => this.setShown(tw.getValue() ?? 0) });
    else this.setShown(0);
  }

  private empty() {
    if (this.busy || !this.poured.length) return;
    audio.whoosh();
    this.resetTube(true);
  }

  private check() {
    if (this.busy) return;
    if (!this.poured.length) {
      this.feedback.setText(t('potion.howto'));
      squash(this, this.feedback, 0.15);
      return;
    }
    const ms = this.time.now - this.startedAt;
    if (eq(this.level, this.recipe.target)) {
      this.busy = true;
      state().math.record('fracciones', this.fails === 0, ms);
      const s = state();
      s.setFlag(`pocion_${this.roundIdx + 1}`);
      const n = s.reward(`pocion_${this.roundIdx + 1}`, this.fails === 0 ? 3 : 2);
      s.save();
      audio.success();
      sparkle(this, TUBE_X, TUBE_BOTTOM - TUBE_H / 2, 30);
      if (n) this.crystals.fly(n, TUBE_X, TUBE_BOTTOM - TUBE_H / 2);
      this.feedback.setText(t('potion.right'));
      squash(this, this.feedback, 0.2);
      const light = this.doorLights[this.roundIdx];
      light.setFillStyle(ROUND_COLORS[this.roundIdx].fill);
      this.tweens.add({ targets: light, scale: 1.6, duration: 160, yoyo: true });
      this.time.delayedCall(1500, () => {
        this.roundIdx++;
        this.busy = false;
        if (this.roundIdx < ROUNDS) this.startRound();
        else this.finish();
      });
      return;
    }
    this.fails++;
    audio.boing();
    this.feedback.setText(cmp(this.level, this.recipe.target) < 0 ? t('potion.low') : t('potion.high'));
    squash(this, this.feedback, 0.15);
    if (this.fails >= 2) this.showHint();
  }

  private showHint() {
    if (this.hinted) return;
    this.hinted = true;
    this.drawMarks();
    this.time.delayedCall(1200, () => {
      if (!this.busy) this.feedback.setText(t('potion.hint'));
    });
  }

  private finish() {
    const s = state();
    s.setFlag('pociones_listas');
    s.save();
    for (const c of this.cups) c.c.destroy();
    this.cups = [];
    this.feedback.setText(t('potion.done'));
    audio.giggle();
    for (const l of this.doorLights) this.tweens.add({ targets: l, scale: 1.4, duration: 300, yoyo: true, repeat: 2 });
    this.time.delayedCall(1800, () => goTo(this, 'Lab'));
  }
}

import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { makeRng } from '../systems/math/rng';
import { comboMultiplier, matches, multipleWave, productWave, type Rule, targetsLeft, type Wave } from '../systems/math/rules';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { CrystalCounter } from '../ui/CrystalCounter';
import { goTo, sparkle, squash } from '../ui/fx';
import { ptext } from '../ui/text';
import { ROOMS, roomTexture } from './art/backdrops';

const WAVES = 3;
const HORN = { x: 92, y: 268 };
// casillas donde aparecen las sombras (4 x 3), lejos de Lumi y de los textos
const SLOTS: { x: number; y: number }[] = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) SLOTS.push({ x: 220 + c * 108 + (r % 2) * 30, y: 112 + r * 78 });

interface Shadow {
  n: number;
  c: Phaser.GameObjects.Container;
  alive: boolean;
}

/**
 * Puntería: sombras con números tapan la mesa de pociones. Lumi lanza destellos con el cuerno a la sombra que
 * se toca. Acertar seguido sube el combo y el multiplicador; fallar solo reinicia el combo, con una frase suave.
 */
export class AimScene extends Phaser.Scene {
  private wave!: Wave;
  private waveIdx = 0;
  private ruleIdx = 0;
  private shadows: Shadow[] = [];
  private combo = 0;
  private bestCombo = 0;
  private score = 0;
  private fails = 0;
  private ruleFails = 0;
  private ruleStart = 0;
  private busy = false;
  private ruleText!: Phaser.GameObjects.BitmapText;
  private waveText!: Phaser.GameObjects.BitmapText;
  private comboText!: Phaser.GameObjects.BitmapText;
  private scoreText!: Phaser.GameObjects.BitmapText;
  private feedback!: Phaser.GameObjects.BitmapText;
  private lumi!: Phaser.GameObjects.Sprite;
  private crystals!: CrystalCounter;
  private lastK?: number;

  constructor() {
    super('Aim');
  }

  create() {
    Object.assign(this, { waveIdx: 0, combo: 0, bestCombo: 0, score: 0, busy: false, shadows: [], lastK: undefined });
    this.cameras.main.fadeIn(250, 27, 16, 48);
    audio.playMusic('terminal');
    this.add.image(0, 0, roomTexture(this, 'lab', GAME_W / 2, GAME_H / 2, ROOMS.lab)).setOrigin(0).setScale(2);
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x0c0620, 0.55).setOrigin(0);

    const banner = this.add.graphics().setDepth(50);
    banner.fillStyle(COLORS.ink, 0.92).fillRoundedRect(150, 8, 340, 50, 12);
    this.ruleText = ptext(this, 320, 25, '', { color: COLORS.gold, origin: [0.5, 0.5], depth: 51 });
    this.waveText = ptext(this, 320, 45, '', { color: COLORS.pinkSoft, origin: [0.5, 0.5], depth: 51 });
    this.comboText = ptext(this, 18, 56, '', { scale: 2, color: COLORS.mint, origin: [0, 0.5], depth: 51 });
    this.scoreText = ptext(this, 18, 80, '', { color: COLORS.cream, origin: [0, 0.5], depth: 51 });
    this.feedback = ptext(this, 360, 334, '', { color: COLORS.cream, origin: [0.5, 0.5], maxWidth: 400, align: 'center', depth: 51 });

    this.lumi = this.add.sprite(80, 340, 'chars', 'lumi/right_0').setScale(3).setOrigin(0.5, 1).setDepth(40).play('lumi_idle_right');
    this.crystals = new CrystalCounter(this, 18, 14);
    new Button(this, GAME_W - 40, 34, '', () => goTo(this, 'Lab'), { icon: 'icon_adios', w: 52, fill: COLORS.cream, depth: 60 });

    this.updateHud();
    this.startWave();
  }

  // ---------- Oleadas ----------

  private startWave() {
    const rng = makeRng();
    const level = state().math.level('reglas');
    this.wave = this.waveIdx === 1 ? productWave(rng, level) : multipleWave(rng, level + (this.waveIdx === 2 ? 1 : 0), this.lastK);
    const first = this.wave.rules[0];
    if (first.kind === 'multiplo') this.lastK = first.k;
    this.ruleIdx = 0;
    this.waveText.setText(t('aim.wave', { n: this.waveIdx + 1 }));
    for (const s of this.shadows) s.c.destroy();
    const slots = Phaser.Utils.Array.Shuffle([...SLOTS]);
    this.shadows = this.wave.numbers.map((n, i) => this.makeShadow(n, slots[i].x, slots[i].y, i));
    this.startRule();
  }

  private get rule(): Rule {
    return this.wave.rules[this.ruleIdx];
  }

  private startRule() {
    const r = this.rule;
    this.ruleText.setText(r.kind === 'multiplo' ? t('aim.ruleMult', { k: r.k }) : t('aim.ruleProd', { a: r.a, b: r.b }));
    squash(this, this.ruleText, 0.2);
    this.ruleFails = 0;
    this.ruleStart = this.time.now;
    this.feedback.setText('');
  }

  private makeShadow(n: number, x: number, y: number, i: number): Shadow {
    const c = this.add.container(x, y).setDepth(20);
    const glow = this.add.image(0, 0, 'glow').setTint(0x8a4fd0).setAlpha(0.45).setScale(0.45).setBlendMode(Phaser.BlendModes.ADD);
    const g = this.add.graphics();
    g.fillStyle(0x1b0f33, 0.95).fillEllipse(0, -2, 64, 52);
    for (let k = -2; k <= 2; k++) g.fillCircle(k * 12, 20 + (k % 2 ? 4 : 0), 8);
    g.fillStyle(0xffffff, 1).fillEllipse(-11, -14, 8, 10).fillEllipse(11, -14, 8, 10);
    g.fillStyle(0x8a4fd0, 1).fillCircle(-10, -13, 2).fillCircle(12, -13, 2);
    const label = ptext(this, 0, 8, String(n), { scale: 2, color: COLORS.cream, origin: [0.5, 0.5] });
    c.add([glow, g, label]);
    c.setSize(76, 70).setInteractive({ useHandCursor: true });
    const s: Shadow = { n, c, alive: true };
    let down = false;
    c.on('pointerdown', () => (down = true));
    c.on('pointerout', () => (down = false));
    c.on('pointerup', () => {
      if (!down) return;
      down = false;
      this.fire(s);
    });
    c.setScale(0);
    this.tweens.add({ targets: c, scale: 1, duration: 260, delay: i * 50, ease: 'Back.easeOut' });
    // flotan despacio: se pueden tocar sin perseguirlas
    this.tweens.add({ targets: c, x: x + Phaser.Math.Between(-14, 14), y: y + Phaser.Math.Between(-10, 10), duration: Phaser.Math.Between(1400, 2200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 300 });
    return s;
  }

  // ---------- Disparo ----------

  private fire(s: Shadow) {
    if (this.busy || !s.alive) return;
    this.busy = true;
    this.lumi.play('lumi_talk_right');
    audio.whoosh();
    const bolt = this.add.image(HORN.x, HORN.y, 'spark').setTint(COLORS.gold).setScale(3).setDepth(45).setBlendMode(Phaser.BlendModes.ADD);
    const trail = this.add.particles(0, 0, 'spark', { follow: bolt, speed: 20, lifespan: 260, scale: { start: 1.6, end: 0 }, tint: [COLORS.gold, COLORS.pink, 0xffffff], frequency: 16 }).setDepth(44);
    this.tweens.add({
      targets: bolt,
      x: s.c.x,
      y: s.c.y,
      duration: 170,
      ease: 'Quad.easeIn',
      onComplete: () => {
        bolt.destroy();
        this.time.delayedCall(260, () => trail.destroy());
        this.lumi.play('lumi_idle_right');
        if (matches(this.rule, s.n)) this.hit(s);
        else this.miss(s);
      },
    });
  }

  private hit(s: Shadow) {
    s.alive = false;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const mult = comboMultiplier(this.combo);
    const pts = 10 * mult;
    this.score += pts;
    audio.crystal();
    if (mult > 1) audio.tone(520 + mult * 120, 0.08, 'square', 0.05);
    sparkle(this, s.c.x, s.c.y, 10 + mult * 6, undefined, 90 + mult * 30);
    this.cameras.main.shake(90 + mult * 30, 0.003 + mult * 0.002);
    const pop = ptext(this, s.c.x, s.c.y - 30, `+${pts}`, { scale: 2, color: mult > 1 ? COLORS.gold : COLORS.cream, origin: [0.5, 0.5], depth: 60 });
    this.tweens.add({ targets: pop, y: pop.y - 30, alpha: 0, duration: 700, onComplete: () => pop.destroy() });
    this.tweens.killTweensOf(s.c);
    this.tweens.add({ targets: s.c, scale: 0, angle: 90, duration: 220, onComplete: () => s.c.destroy() });
    this.updateHud();
    this.busy = false;

    const left = targetsLeft(this.rule, this.shadows.filter((x) => x.alive).map((x) => x.n));
    if (left > 0) return;
    state().math.record('reglas', this.ruleFails === 0, this.time.now - this.ruleStart);
    if (this.ruleIdx + 1 < this.wave.rules.length) {
      this.ruleIdx++;
      this.time.delayedCall(350, () => this.startRule());
      return;
    }
    this.endWave();
  }

  private miss(s: Shadow) {
    this.combo = 0;
    this.fails++;
    this.ruleFails++;
    audio.giggle();
    this.tweens.add({ targets: s.c, angle: { from: -12, to: 12 }, duration: 80, yoyo: true, repeat: 2, onComplete: () => s.c.setAngle(0) });
    const r = this.rule;
    this.feedback.setText(r.kind === 'multiplo' ? t('aim.missMult', { n: s.n, k: r.k }) : t('aim.missProd', { a: r.a, b: r.b, n: s.n }));
    squash(this, this.feedback, 0.15);
    if (this.ruleFails >= 2) this.time.delayedCall(900, () => this.showHint());
    this.updateHud();
    this.busy = false;
  }

  /** Pista: contar de k en k (múltiplos) o los primeros grupos de b (productos), sin dar el último. */
  private showHint() {
    const r = this.rule;
    if (r.kind === 'multiplo') {
      const list = [1, 2, 3, 4, 5].map((i) => i * r.k).join(', ');
      this.feedback.setText(t('aim.hintMult', { k: r.k, list }));
    } else {
      const list = Array.from({ length: Math.max(1, r.a - 1) }, (_, i) => (i + 1) * r.b).join(', ');
      this.feedback.setText(t('aim.hintProd', { a: r.a, b: r.b, list }));
    }
  }

  private endWave() {
    this.busy = true;
    for (const s of this.shadows.filter((x) => x.alive)) {
      s.alive = false;
      this.tweens.killTweensOf(s.c);
      this.tweens.add({ targets: s.c, alpha: 0, y: s.c.y - 30, duration: 400, onComplete: () => s.c.destroy() });
    }
    const n = state().reward(`punteria_${this.waveIdx + 1}`, 2);
    if (n) this.crystals.fly(n, 320, 180);
    audio.success();
    this.time.delayedCall(900, () => {
      this.waveIdx++;
      this.busy = false;
      if (this.waveIdx < WAVES) this.startWave();
      else this.finish();
    });
  }

  private updateHud() {
    const mult = comboMultiplier(this.combo);
    this.comboText.setText(mult > 1 ? t('aim.combo', { m: mult }) : '');
    this.scoreText.setText(t('aim.score', { s: this.score }));
  }

  private finish() {
    const s = state();
    s.setFlag('sombras_limpias');
    const n = s.reward('sombras', 4);
    s.save();
    this.ruleText.setText(t('aim.done'));
    this.waveText.setText(t('aim.summary', { s: this.score, c: this.bestCombo }));
    this.feedback.setText('');
    sparkle(this, 320, 180, 40, undefined, 160);
    if (n) this.crystals.fly(n, 320, 180);
    this.lumi.play('lumi_talk_right');
    audio.giggle();
    this.time.delayedCall(2600, () => goTo(this, 'Lab'));
  }
}

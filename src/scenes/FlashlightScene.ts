import Phaser from 'phaser';
import { COLORS, GAME_H, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { generateProblem, type Problem } from '../systems/math/generators';
import { makeRng, type Rng } from '../systems/math/rng';
import { beamLength, charge, CHARGE, clockHour, drain, inCone, NIGHT_MS } from '../systems/night';
import { state } from '../systems/state';
import { t } from '../systems/strings';
import { Button } from '../ui/Button';
import { goTo, sparkle } from '../ui/fx';
import { ptext } from '../ui/text';
import { ROOMS, roomTexture, WALL_H } from './art/backdrops';

const HALF_ANGLE = 0.38;
const ORIGIN = { x: GAME_W / 2, y: GAME_H - 58 };
const CATCH_DIST = 46;
const SPAWNS = [
  { x: 30, y: 230 },
  { x: 30, y: 320 },
  { x: GAME_W - 30, y: 230 },
  { x: GAME_W - 30, y: 320 },
  { x: 160, y: WALL_H + 24 },
  { x: GAME_W - 160, y: WALL_H + 24 },
];

type Phase = 'intro' | 'play' | 'math' | 'lose' | 'win';

/**
 * La noche en el pasillo: la jugadora apunta la linterna (arrastrando o tocando). Puntadas avanza en la
 * oscuridad y se congela cuando la luz la alcanza. La batería se gasta; las cajas de pilas se abren con una
 * multiplicación ("3 cajas × 4 pilas"). Hay que aguantar de 12:00 a 6:00. Perder es un susto corto y se
 * reintenta al instante; con sustos suaves no hay acercamiento brusco.
 */
export class FlashlightScene extends Phaser.Scene {
  private phase: Phase = 'intro';
  private rng!: Rng;
  private elapsed = 0;
  private battery = 100;
  private aim = -Math.PI / 2;
  private dark!: Phaser.GameObjects.RenderTexture;
  private cone!: Phaser.GameObjects.Graphics;
  private pul!: Phaser.GameObjects.Sprite;
  private pun!: Phaser.GameObjects.Sprite;
  private punEyes!: Phaser.GameObjects.Container;
  private punLit = 0;
  private punSpeed = 30;
  private crates: Phaser.GameObjects.Image[] = [];
  private clockText!: Phaser.GameObjects.BitmapText;
  private batteryBar!: Phaser.GameObjects.Graphics;
  private crateTimer = 0;
  private ambientTimer = 0;
  private flicker = 0;
  private soft = true;
  private mathFails = 0;
  private hintNext = false;

  constructor() {
    super('Flashlight');
  }

  create() {
    this.phase = 'intro';
    this.rng = makeRng();
    this.elapsed = 0;
    this.battery = 100;
    this.aim = -Math.PI / 2;
    this.crates = [];
    this.punLit = 0;
    this.crateTimer = 4000;
    this.ambientTimer = 2000;
    this.mathFails = 0;
    this.soft = state().data.settings.scare === 'suave';
    this.punSpeed = this.soft ? 26 : 34;
    this.cameras.main.fadeIn(400, 0, 0, 0);
    audio.playMusic('noche');

    this.add.image(0, 0, roomTexture(this, 'hall', GAME_W / 2, GAME_H / 2, ROOMS.pasillo)).setOrigin(0).setScale(2);
    // decorado del pasillo
    this.add.image(320, WALL_H + 2, 'props', 'puerta').setScale(2).setOrigin(0.5, 1).setTint(0x8a7aa8);
    this.add.image(150, 30, 'props', 'cuadro').setScale(2).setOrigin(0.5, 0).setTint(0x8a7aa8);
    this.add.image(490, 30, 'props', 'cuadro').setScale(2).setOrigin(0.5, 0).setTint(0x8a7aa8).setFlipX(true);
    this.add.image(570, 180, 'interiors', 'palma').setScale(2).setOrigin(0.5, 1).setTint(0x8a7aa8);
    this.add.image(84, 170, 'interiors', 'lampara_pie').setScale(2).setOrigin(0.5, 1).setTint(0x6a5a88);
    this.add.image(230, 172, 'interiors', 'estante_libros').setScale(2).setOrigin(0.5, 1).setTint(0x6a5a88);

    this.pun = this.add.sprite(SPAWNS[0].x, SPAWNS[0].y, 'chars', 'puntadas/down_0').setScale(2).setOrigin(0.5, 1).setDepth(10);
    this.pun.play('puntadas_walk');
    this.pul = this.add.sprite(ORIGIN.x, GAME_H - 6, 'chars', 'pulguita/up_0').setScale(2).setOrigin(0.5, 1).setDepth(400);
    this.pul.play('pulguita_idle_up');

    this.dark = this.add.renderTexture(0, 0, GAME_W, GAME_H).setOrigin(0).setDepth(500);
    this.cone = this.make.graphics({}, false);
    // ojos de botón que brillan en la oscuridad (por encima de la capa negra)
    const eyeL = this.add.image(-5, 0, 'glow').setScale(0.07).setTint(0x3fb8e8);
    const eyeR = this.add.image(5, 0, 'glow').setScale(0.07).setTint(0xffd34a);
    this.punEyes = this.add.container(0, 0, [eyeL, eyeR]).setDepth(600).setBlendMode(Phaser.BlendModes.ADD);

    this.clockText = ptext(this, GAME_W / 2, 20, '12:00', { scale: 3, color: COLORS.cream, origin: [0.5, 0.5], depth: 900 });
    ptext(this, GAME_W - 150, 14, t('night.battery'), { scale: 1, color: COLORS.cream, origin: [0, 0.5], depth: 900 });
    this.batteryBar = this.add.graphics().setDepth(900);
    new Button(this, 34, 30, '', () => this.exit(), { icon: 'icon_adios', w: 52, fill: COLORS.cream, depth: 900 });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.aimAt(p));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.aimAt(p));

    this.placePuntadas();
    this.render();
    this.showIntro();
  }

  private aimAt(p: Phaser.Input.Pointer) {
    if (this.phase !== 'play') return;
    const a = Phaser.Math.Angle.Between(ORIGIN.x, ORIGIN.y, p.worldX, p.worldY);
    // La linterna apunta hacia arriba y a los lados, nunca hacia atrás.
    this.aim = Phaser.Math.Clamp(a > Math.PI / 2 ? a - Math.PI * 2 : a, -Math.PI + 0.15, -0.15);
    const dx = Math.cos(this.aim);
    this.pul.setFrame(dx < -0.55 ? 'pulguita/left_0' : dx > 0.55 ? 'pulguita/right_0' : 'pulguita/up_0');
    this.pul.anims.stop();
  }

  // ---------- Bucle ----------

  update(_t: number, dt: number) {
    if (this.phase === 'play') {
      this.elapsed += dt;
      this.battery = drain(this.battery, dt);
      this.stepPuntadas(dt);
      this.stepCrates(dt);
      this.stepAmbient(dt);
      if (this.elapsed >= NIGHT_MS) this.win();
    }
    this.render();
  }

  private beam() {
    let len = beamLength(this.battery);
    if (this.battery < 15 && this.phase === 'play') {
      this.flicker -= 1;
      if (this.flicker <= 0 && Math.random() < 0.03) {
        this.flicker = 6;
        audio.flicker();
      }
      if (this.flicker > 0) len *= 0.35;
    }
    return len;
  }

  private render() {
    const len = this.beam();
    const g = this.cone;
    g.clear();
    // capas para un borde suave: cada capa borra un poco más de oscuridad
    const layers = [
      { k: 1.0, a: 0.35, w: 1.25 },
      { k: 0.92, a: 0.45, w: 1.0 },
      { k: 0.8, a: 0.6, w: 0.8 },
    ];
    for (const l of layers) {
      const half = HALF_ANGLE * l.w;
      const L = len * l.k;
      g.fillStyle(0xffffff, l.a);
      g.beginPath();
      g.moveTo(ORIGIN.x, ORIGIN.y);
      for (let i = 0; i <= 10; i++) {
        const a = this.aim - half + (2 * half * i) / 10;
        g.lineTo(ORIGIN.x + Math.cos(a) * L, ORIGIN.y + Math.sin(a) * L);
      }
      g.closePath();
      g.fillPath();
    }
    g.fillStyle(0xffffff, 0.5).fillCircle(ORIGIN.x, ORIGIN.y + 20, 44);
    g.fillStyle(0xffffff, 0.35).fillCircle(ORIGIN.x, ORIGIN.y + 20, 60);
    this.dark.clear();
    this.dark.fill(0x07040f, this.phase === 'win' ? 0.3 : 0.94);
    this.dark.erase(g);
    this.drawHud();
    const lit = this.isLit(this.pun);
    this.punEyes.setVisible(!lit && this.pun.visible).setPosition(this.pun.x, this.pun.y - 46);
  }

  private isLit(o: { x: number; y: number }) {
    const p = { x: o.x, y: o.y - 20 };
    // Solo el cono congela a Puntadas: el halo alrededor de Pulguita es para que se vea a sí misma.
    return inCone(ORIGIN, this.aim, this.beam(), HALF_ANGLE * 1.1, p);
  }

  private drawHud() {
    this.clockText.setText(this.phase === 'win' ? '6:00' : t('night.hour', { h: clockHour(this.elapsed) }));
    const g = this.batteryBar;
    const x = GAME_W - 150;
    const w = 112;
    g.clear();
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(x - 2, 22, w + 4, 18, 5);
    g.fillRect(x + w + 2, 27, 5, 8);
    g.fillStyle(0x2a1840, 1).fillRoundedRect(x, 24, w, 14, 4);
    const col = this.battery > 40 ? COLORS.mint : this.battery > 15 ? COLORS.gold : COLORS.pink;
    if (this.battery > 0) g.fillStyle(col, 1).fillRoundedRect(x, 24, Math.max(6, (w * this.battery) / 100), 14, 4);
  }

  // ---------- Puntadas ----------

  private placePuntadas() {
    const far = SPAWNS.filter((s) => Phaser.Math.Distance.Between(s.x, s.y, this.pun.x, this.pun.y) > 120);
    const s = far[Math.floor(this.rng() * far.length)] ?? SPAWNS[0];
    this.pun.setPosition(s.x, s.y).setVisible(true).setAlpha(1);
    this.pun.play('puntadas_walk');
    this.punLit = 0;
  }

  private stepPuntadas(dt: number) {
    const lit = this.isLit(this.pun);
    if (lit) {
      this.punLit += dt;
      if (this.pun.anims.currentAnim?.key !== 'puntadas_laugh') {
        this.pun.play('puntadas_laugh');
        audio.giggle();
      }
      // Tras un rato iluminada se escabulle a otro rincón.
      if (this.punLit > 1400) {
        this.punLit = 0;
        this.tweens.add({
          targets: this.pun,
          alpha: 0,
          duration: 250,
          onComplete: () => {
            if (this.phase === 'play') this.placePuntadas();
          },
        });
      }
      return;
    }
    if (this.pun.alpha < 1) return;
    if (this.pun.anims.currentAnim?.key !== 'puntadas_walk') this.pun.play('puntadas_walk');
    const target = { x: ORIGIN.x, y: GAME_H - 10 };
    const d = Phaser.Math.Distance.BetweenPoints(this.pun, target);
    const speed = this.punSpeed * (this.battery <= 0 ? 1.5 : 1) * (1 + this.elapsed / NIGHT_MS / 2);
    const step = (speed * dt) / 1000;
    this.pun.x += ((target.x - this.pun.x) / d) * step;
    this.pun.y += ((target.y - this.pun.y) / d) * step;
    this.pun.setFlipX(target.x < this.pun.x);
    this.pun.setDepth(this.pun.y);
    if (d < CATCH_DIST) this.lose();
  }

  // ---------- Cajas de pilas ----------

  private stepCrates(dt: number) {
    this.crateTimer -= dt;
    const want = this.battery < 70 ? 2 : 1;
    if (this.crateTimer <= 0 && this.crates.length < want) {
      this.crateTimer = 7000;
      const x = 80 + this.rng() * (GAME_W - 160);
      const y = WALL_H + 50 + this.rng() * 110;
      const crate = this.add.image(x, y, 'props', 'caja_pilas').setScale(2).setOrigin(0.5, 1).setDepth(y).setInteractive({ useHandCursor: true });
      const glint = this.add.image(x, y - 30, 'glow').setScale(0.25).setTint(COLORS.gold).setDepth(650).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
      this.tweens.add({ targets: glint, alpha: 0.15, duration: 700, yoyo: true, repeat: -1 });
      crate.setData('glint', glint);
      crate.on('pointerup', () => this.openCrate(crate));
      this.crates.push(crate);
    }
  }

  private openCrate(crate: Phaser.GameObjects.Image) {
    if (this.phase !== 'play') return;
    audio.open();
    const level = state().math.level('multiplicacion');
    const p = generateProblem(this.rng, 'multiplicacion', level, 3);
    this.phase = 'math';
    this.showMath(p, crate);
  }

  private removeCrate(crate: Phaser.GameObjects.Image) {
    (crate.getData('glint') as Phaser.GameObjects.Image | undefined)?.destroy();
    crate.destroy();
    this.crates = this.crates.filter((c) => c !== crate);
  }

  private showMath(p: Problem, crate: Phaser.GameObjects.Image) {
    const started = this.time.now;
    const c = this.add.container(0, 0).setDepth(1000);
    const g = this.add.graphics();
    g.fillStyle(COLORS.ink, 0.6).fillRect(0, 0, GAME_W, GAME_H);
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(GAME_W / 2 - 210, 40, 420, 250, 18);
    g.fillStyle(0x3a2260, 1).fillRoundedRect(GAME_W / 2 - 206, 44, 412, 242, 16);
    c.add(g);
    c.add(this.add.image(GAME_W / 2 - 150, 96, 'props', 'caja_pilas').setScale(2.5));
    c.add(ptext(this, GAME_W / 2 + 30, 84, t('night.boxes', { a: p.a, b: p.b }), { scale: 2, color: COLORS.cream, origin: [0.5, 0.5] }));
    c.add(ptext(this, GAME_W / 2 + 30, 114, t('night.pick'), { scale: 2, color: COLORS.gold, origin: [0.5, 0.5] }));
    if (this.hintNext) this.drawGroups(c, p, 160);
    const feedback = ptext(this, GAME_W / 2, 196, '', { color: COLORS.pinkSoft, origin: [0.5, 0.5] });
    c.add(feedback);
    let answered = false;
    p.options.forEach((opt, i) => {
      const b = new Button(this, GAME_W / 2 + (i - 1) * 120, 246, String(opt), () => {
        if (answered) return;
        const ok = opt === p.answer;
        const res = state().math.record('multiplicacion', ok, this.time.now - started);
        state().save();
        if (ok) {
          answered = true;
          this.mathFails = 0;
          this.hintNext = false;
          audio.battery();
          feedback.setText(t('night.charged', { n: CHARGE })).setTint(COLORS.mint);
          sparkle(this, b.x, b.y, 16).setDepth(1100);
          this.battery = charge(this.battery);
          this.time.delayedCall(700, () => {
            c.destroy();
            this.removeCrate(crate);
            this.phase = 'play';
          });
        } else {
          this.mathFails++;
          audio.boing();
          b.setEnabled(false);
          feedback.setText(t('night.stuck'));
          if (res.offerHint || this.mathFails >= 2) this.hintNext = true;
          if (this.hintNext) this.drawGroups(c, p, 160);
        }
      }, { w: 96, h: 52, fill: COLORS.cream, scale: 3 });
      c.add(b);
    });
  }

  /** Pista visual: a grupos de b pilas. */
  private drawGroups(c: Phaser.GameObjects.Container, p: Problem, y: number) {
    if (c.getByName('groups')) return;
    const gr = this.add.container(GAME_W / 2, y).setName('groups');
    const groups = p.visual.groups;
    const per = p.visual.per;
    const gw = Math.min(56, 380 / groups);
    for (let k = 0; k < groups; k++) {
      const x = -((groups - 1) * gw) / 2 + k * gw;
      const box = this.add.graphics();
      box.lineStyle(1, COLORS.gold, 0.8).strokeRoundedRect(x - gw / 2 + 3, -14, gw - 6, 28, 4);
      gr.add(box);
      const cols = Math.ceil(per / 2);
      for (let d = 0; d < per; d++) {
        const px = x - ((cols - 1) * 5) / 2 + Math.floor(d / 2) * 5;
        box.fillStyle(COLORS.mint, 1).fillRect(px - 1, d % 2 ? 2 : -7, 3, 6);
      }
    }
    gr.add(ptext(this, 0, -26, t('night.hintGroups', { a: groups, b: per }), { scale: 1, color: COLORS.gold, origin: [0.5, 0.5] }));
    c.add(gr);
  }

  // ---------- Ambiente ----------

  private stepAmbient(dt: number) {
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 3000 + this.rng() * 4000;
    const r = this.rng();
    if (r < 0.4) {
      // un par de ojitos que parpadean en un rincón oscuro
      const x = this.rng() < 0.5 ? 40 + this.rng() * 120 : GAME_W - 40 - this.rng() * 120;
      const y = WALL_H + this.rng() * 40;
      const eyes = this.add.container(x, y, [this.add.rectangle(-4, 0, 3, 2, 0xffd966), this.add.rectangle(4, 0, 3, 2, 0xffd966)]).setDepth(650);
      this.tweens.add({ targets: eyes, alpha: { from: 0, to: 1 }, duration: 200, yoyo: true, hold: 700, onComplete: () => eyes.destroy() });
    } else if (r < 0.75) {
      for (let i = 0; i < 3; i++) this.time.delayedCall(i * 260, () => audio.footstep(false));
    } else {
      audio.giggle();
    }
  }

  // ---------- Inicio y final ----------

  private showIntro() {
    const c = this.add.container(0, 0).setDepth(1000);
    const portrait = this.add.image(GAME_W / 2, 120, 'portraits', 'puntadas/sospechosa_0');
    c.add([
      this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.ink, 0.7).setOrigin(0),
      portrait,
      ptext(this, GAME_W / 2, 196, t('night.intro'), { scale: 3, color: COLORS.gold, origin: [0.5, 0.5] }),
      ptext(this, GAME_W / 2, 236, t('night.howto'), { color: COLORS.cream, origin: [0.5, 0.5], maxWidth: 560, align: 'center' }),
    ]);
    c.add(
      new Button(this, GAME_W / 2, 300, t('ui.continue'), () => {
        c.destroy();
        this.phase = 'play';
      }, { fill: COLORS.pink }),
    );
  }

  private lose() {
    if (this.phase !== 'play') return;
    this.phase = 'lose';
    audio.scare();
    const c = this.add.container(0, 0).setDepth(1200);
    if (this.soft) {
      // Susto suave: Puntadas aparece riéndose, sin acercamiento brusco.
      c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, COLORS.night, 0.85).setOrigin(0));
      const face = this.add.image(GAME_W / 2, 130, 'portraits', 'puntadas/feliz_1').setAlpha(0);
      c.add(face);
      this.tweens.add({ targets: face, alpha: 1, duration: 300 });
    } else {
      c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000000, 1).setOrigin(0));
      const face = this.add.image(GAME_W / 2, 140, 'portraits', 'puntadas/asustada_2').setScale(0.6);
      c.add(face);
      this.cameras.main.shake(300, 0.02);
      this.tweens.add({ targets: face, scale: 2.4, duration: 180, ease: 'Cubic.easeIn' });
      this.tweens.add({ targets: face, scale: 1, delay: 500, duration: 250 });
    }
    this.time.delayedCall(this.soft ? 500 : 900, () => {
      c.add(ptext(this, GAME_W / 2, 222, t('night.lose'), { scale: 3, color: COLORS.pink, origin: [0.5, 0.5] }));
      c.add(ptext(this, GAME_W / 2, 256, t('night.loseSub'), { color: COLORS.cream, origin: [0.5, 0.5] }));
      c.add(new Button(this, GAME_W / 2 - 90, 310, t('ui.retry'), () => this.scene.restart(), { fill: COLORS.pink }));
      c.add(new Button(this, GAME_W / 2 + 90, 310, '', () => this.exit(), { icon: 'icon_adios', w: 52, fill: COLORS.cream }));
    });
  }

  private win() {
    this.phase = 'win';
    this.pun.setVisible(false);
    this.punEyes.setVisible(false);
    const s = state();
    s.setFlag('noche_superada');
    const n = s.reward('noche', 10);
    audio.success();
    audio.playMusic('hotel');
    const sun = this.add.rectangle(0, 0, GAME_W, GAME_H, 0xffd1a0, 0).setOrigin(0).setDepth(800).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: sun, fillAlpha: 0.35, duration: 1200 });
    this.pul.play('pulguita_celebrate');
    for (let i = 0; i < 5; i++) this.time.delayedCall(i * 200, () => sparkle(this, 120 + i * 100, 120, 14).setDepth(1300));
    const c = this.add.container(0, 0).setDepth(1300);
    c.add(ptext(this, GAME_W / 2, 120, t('night.win'), { scale: 4, color: COLORS.gold, origin: [0.5, 0.5] }));
    if (n) c.add(ptext(this, GAME_W / 2, 166, `+${n}`, { scale: 3, color: COLORS.pinkSoft, origin: [0.5, 0.5] }));
    this.time.delayedCall(900, () => c.add(new Button(this, GAME_W / 2, 300, t('ui.continue'), () => goTo(this, 'Reception'), { fill: COLORS.pink })));
  }

  private exit() {
    goTo(this, 'Reception');
  }
}

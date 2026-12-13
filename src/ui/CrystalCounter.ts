import Phaser from 'phaser';
import { COLORS, GAME_W } from '../config';
import { audio } from '../systems/audio';
import { state } from '../systems/state';
import { pinToScreen } from './pin';
import { ptext } from './text';
import { sparkle } from './fx';

/** Contador de cristales del HUD, con cristales que vuelan hasta él y lluvia para los logros grandes. */
export class CrystalCounter extends Phaser.GameObjects.Container {
  private shown: number;
  private label: Phaser.GameObjects.BitmapText;
  private icon: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x = 10, y = 8) {
    super(scene, x, y);
    this.shown = state().data.crystals;
    const g = scene.add.graphics();
    g.fillStyle(COLORS.ink, 0.85).fillRoundedRect(0, 0, 86, 30, 15);
    g.lineStyle(2, COLORS.pink, 1).strokeRoundedRect(1, 1, 84, 28, 14);
    this.icon = scene.add.image(17, 15, 'props', 'cristal').setScale(2);
    this.label = ptext(scene, 34, 15, String(this.shown), { color: COLORS.pinkSoft, origin: [0, 0.5] });
    this.add([g, this.icon, this.label]);
    pinToScreen(this).setDepth(9000);
    scene.add.existing(this);
  }

  private setShown(n: number) {
    this.shown = n;
    this.label.setText(String(n));
    this.scene.tweens.add({ targets: this.icon, scale: { from: 2.8, to: 2 }, duration: 160 });
  }

  /** Muestra la entrega de `n` cristales que salen de (sx, sy) en coordenadas de pantalla. */
  fly(n: number, sx: number, sy: number) {
    if (n <= 0) return;
    const target = state().data.crystals;
    const start = target - n;
    const shownCount = Math.min(n, 10);
    for (let i = 0; i < shownCount; i++) {
      const c = this.scene.add.image(sx, sy, 'props', 'cristal').setScrollFactor(0).setDepth(9700).setScale(2);
      const mx = sx + Phaser.Math.Between(-60, 60);
      const my = sy - Phaser.Math.Between(30, 80);
      const path = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(sx, sy), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(this.x + 17, this.y + 15));
      const prog = { t: 0 };
      this.scene.tweens.add({
        targets: prog,
        t: 1,
        delay: i * 90,
        duration: 650,
        ease: 'Sine.easeIn',
        onUpdate: () => {
          const p = path.getPoint(prog.t);
          c.setPosition(p.x, p.y).setAngle(prog.t * 360);
        },
        onComplete: () => {
          c.destroy();
          audio.crystal();
          const value = i === shownCount - 1 ? target : Math.min(target, start + Math.round(((i + 1) * n) / shownCount));
          this.setShown(value);
        },
      });
    }
  }

  /** Lluvia de cristales por toda la pantalla (logros grandes). */
  rain(n: number) {
    const count = Math.min(24, n * 3);
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Between(40, GAME_W - 40);
      const c = this.scene.add.image(x, -10, 'props', 'cristal').setScrollFactor(0).setDepth(9650).setScale(2);
      this.scene.tweens.add({
        targets: c,
        y: Phaser.Math.Between(150, 260),
        angle: Phaser.Math.Between(-180, 180),
        delay: i * 50,
        duration: 600,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          if (i % 6 === 0) sparkle(this.scene, c.x, c.y, 6).setScrollFactor(0);
          this.scene.tweens.add({ targets: c, alpha: 0, delay: 300, duration: 300, onComplete: () => c.destroy() });
        },
      });
    }
    this.scene.time.delayedCall(700, () => this.fly(n, GAME_W / 2, 200));
  }

  sync() {
    this.setShown(state().data.crystals);
  }
}

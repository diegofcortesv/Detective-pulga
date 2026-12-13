import Phaser from 'phaser';
import { viewWidth } from '../render';
import { COLORS } from '../config';
import { audio } from '../systems/audio';
import { ptext } from './text';

/** Burbuja corta sobre un personaje del mundo (Lumi comenta, Pulguita piensa en voz alta). */
export class SpeechBubble extends Phaser.GameObjects.Container {
  private follow?: { x: number; y: number };
  private dy: number;

  constructor(scene: Phaser.Scene, text: string, follow: { x: number; y: number }, opts: { dy?: number; voice?: string; ms?: number } = {}) {
    super(scene, follow.x, follow.y);
    this.follow = follow;
    this.dy = opts.dy ?? -40;
    const label = ptext(scene, 0, 0, text, { color: COLORS.ink, shadow: false, maxWidth: 220, align: 'center', origin: [0.5, 0.5] });
    const w = Math.min(232, label.width + 20);
    const h = label.height + 14;
    const g = scene.add.graphics();
    g.fillStyle(COLORS.ink, 1).fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 10);
    g.fillTriangle(-7, h / 2, 7, h / 2, 0, h / 2 + 9);
    g.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    g.fillTriangle(-5, h / 2 - 1, 5, h / 2 - 1, 0, h / 2 + 5);
    this.add([g, label]);
    this.setDepth(8500).setSize(w, h);
    this.y += this.dy - h / 2;
    this.setScale(0.3).setAlpha(0);
    scene.tweens.add({ targets: this, scale: 1, alpha: 1, duration: 180, ease: 'Back.easeOut' });
    if (opts.voice) for (let i = 0; i < Math.min(6, text.length / 4); i++) scene.time.delayedCall(i * 70, () => audio.blip(opts.voice));
    scene.add.existing(this);
    this.track();
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.track, this);
    this.once(Phaser.GameObjects.Events.DESTROY, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.track, this));
    scene.time.delayedCall(opts.ms ?? 1800 + text.length * 55, () => this.dismiss());
  }

  private track() {
    if (!this.follow || !this.active) return;
    const h = (this.height as number) || 20;
    const w = (this.width as number) || 40;
    // Que la burbuja no se salga de la pantalla aunque el personaje esté en el borde.
    const cam = this.scene.cameras.main;
    const x = Phaser.Math.Clamp(this.follow.x, cam.scrollX + w / 2 + 6, cam.scrollX + viewWidth(cam) - w / 2 - 6);
    this.setPosition(Math.round(x), Math.round(this.follow.y + this.dy - h / 2));
  }

  dismiss() {
    if (!this.active) return;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.track, this);
    this.scene.tweens.add({ targets: this, alpha: 0, scale: 0.6, duration: 150, onComplete: () => this.destroy() });
  }
}

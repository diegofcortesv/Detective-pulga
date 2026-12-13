import Phaser from 'phaser';

export const SPARK_COLORS = [0xff6fb5, 0xffd966, 0xffffff, 0xb9a2f4, 0x7df9d0];

/** Estallido de chispas (partículas cuadradas de pixel art). */
export function sparkle(scene: Phaser.Scene, x: number, y: number, count = 12, colors = SPARK_COLORS, speed = 90, depth = 5000) {
  const em = scene.add.particles(x, y, 'spark', {
    speed: { min: speed * 0.35, max: speed },
    angle: { min: 0, max: 360 },
    lifespan: { min: 350, max: 700 },
    scale: { start: 1, end: 0 },
    gravityY: 120,
    tint: colors,
    emitting: false,
  });
  em.setDepth(depth);
  em.explode(count);
  scene.time.delayedCall(900, () => em.destroy());
  return em;
}

/** Estrellitas que suben suave (brillo intermitente de objetos interactivos). */
export function twinkle(scene: Phaser.Scene, x: number, y: number, depth = 4000) {
  const s = scene.add.image(x, y, 'star').setDepth(depth).setScale(0).setTint(0xfff3b0);
  scene.tweens.add({
    targets: s,
    scale: { from: 0, to: 1 },
    y: y - 6,
    angle: 90,
    yoyo: true,
    duration: 380,
    ease: 'Sine.easeOut',
    onComplete: () => s.destroy(),
  });
}

/** Rebote al tocar algo. */
export function squash(scene: Phaser.Scene, target: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject, amount = 0.12) {
  const t = target as unknown as { scaleX: number; scaleY: number };
  const sx = t.scaleX;
  const sy = t.scaleY;
  scene.tweens.add({ targets: target, scaleX: sx * (1 + amount), scaleY: sy * (1 - amount), duration: 70, yoyo: true, ease: 'Quad.easeOut', onComplete: () => {
    t.scaleX = sx;
    t.scaleY = sy;
  } });
}

/** Texto flotante que sube y desaparece. */
export function floatText(scene: Phaser.Scene, obj: Phaser.GameObjects.BitmapText) {
  scene.tweens.add({ targets: obj, y: obj.y - 24, alpha: { from: 1, to: 0 }, duration: 1100, ease: 'Sine.easeOut', onComplete: () => obj.destroy() });
}

/** Fundido de salida y cambio de escena. */
export function goTo(scene: Phaser.Scene, key: string, data?: object, ms = 280) {
  scene.input.enabled = false;
  scene.cameras.main.fadeOut(ms, 27, 16, 48);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}

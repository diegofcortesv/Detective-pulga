import Phaser from 'phaser';
import { COLORS } from '../config';

export interface TextOpts {
  scale?: number;
  color?: number;
  /** Color de la sombra; false para no dibujarla. */
  shadow?: number | false;
  maxWidth?: number;
  align?: 'left' | 'center' | 'right';
  origin?: [number, number];
  depth?: number;
}

/** Texto con la fuente pixel del juego (6x11, blanca y teñida). */
export function ptext(scene: Phaser.Scene, x: number, y: number, str: string, o: TextOpts = {}): Phaser.GameObjects.BitmapText {
  const scale = o.scale ?? 2;
  const t = scene.add.bitmapText(x, y, 'pixel', str);
  t.setScale(scale);
  // Phaser mide el ajuste de línea ya multiplicado por la escala del objeto.
  if (o.maxWidth) t.setMaxWidth(o.maxWidth);
  if (o.align === 'center') t.setCenterAlign();
  else if (o.align === 'right') t.setRightAlign();
  t.setTint(o.color ?? COLORS.cream);
  if (o.shadow !== false) t.setDropShadow(1, 1, o.shadow ?? COLORS.ink, 1);
  t.setOrigin(...(o.origin ?? [0, 0]));
  if (o.depth !== undefined) t.setDepth(o.depth);
  return t;
}

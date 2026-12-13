/**
 * Rig de expresiones para retratos: a partir de unos puntos de anclaje genera ojos, cejas, boca, rubor y
 * gotas de sudor como formas. Así cada personaje comparte la misma gramática de expresiones.
 */
import type { Shape } from './shapes';

export const EXPRESSIONS = ['neutral', 'feliz', 'pensativa', 'asustada', 'sospechosa'] as const;
export type Expression = (typeof EXPRESSIONS)[number];
/** 0 = boca cerrada, 1 = entreabierta, 2 = abierta. */
export type MouthFrame = 0 | 1 | 2;

export interface Rig {
  eyeL: [number, number];
  eyeR: [number, number];
  /** Radio del ojo. */
  eye: [number, number];
  /** "round" ojos con iris; "button" ojos de botón que no parpadean. */
  eyeStyle?: 'round' | 'button';
  white?: string;
  /** Iris en tres tonos "base/sombra/luz". */
  iris?: string;
  pupil?: string;
  lash: string;
  /** Color de piel para el párpado caído. */
  lid: string;
  /** Botones: un color por ojo y color de los agujeros. */
  buttons?: [string, string];
  buttonHole?: string;
  brow?: string;
  browW?: number;
  /** Altura de las cejas respecto a los ojos (negativo = arriba). */
  browDy?: number;
  mouth: [number, number];
  mouthStyle?: 'normal' | 'stitch' | 'muzzle';
  /** Escala de la boca. */
  ms?: number;
  lipLine: string;
  mouthIn: string;
  teeth?: string;
  tongue?: string;
  blush?: string;
  cheekL?: [number, number];
  cheekR?: [number, number];
  sweat?: string;
}

interface ExprSpec {
  eye: 'open' | 'happy' | 'wide' | 'half';
  gaze: [number, number];
  /** dy: alto de la ceja; inner: + baja el extremo interior (enojo), - lo sube (preocupación); raise: cejas distintas. */
  brows: { dy: number; inner: number; leftDy?: number; rightDy?: number };
  mouth: 'line' | 'smile' | 'small' | 'o' | 'smirk';
  mouthDx?: number;
  sweat?: boolean;
  blush?: boolean;
}

const SPEC: Record<Expression, ExprSpec> = {
  neutral: { eye: 'open', gaze: [0, 0], brows: { dy: 0, inner: 0 }, mouth: 'line', blush: true },
  feliz: { eye: 'happy', gaze: [0, 0], brows: { dy: -2, inner: -1 }, mouth: 'smile', blush: true },
  pensativa: { eye: 'open', gaze: [2, -2], brows: { dy: 0, inner: 0, leftDy: -3, rightDy: 1 }, mouth: 'small', mouthDx: 3 },
  asustada: { eye: 'wide', gaze: [0, 0], brows: { dy: -3, inner: -2 }, mouth: 'o', sweat: true },
  sospechosa: { eye: 'half', gaze: [2, 0], brows: { dy: 1, inner: 2 }, mouth: 'smirk', blush: false },
};

export function faceShapes(rig: Rig, expr: Expression, mouthFrame: MouthFrame, blink: boolean): Shape[] {
  const sp = SPEC[expr];
  const out: Shape[] = [];
  const [rx, ry] = rig.eye;

  // rubor
  if (rig.blush && rig.cheekL && rig.cheekR && sp.blush !== false) {
    for (const [cx, cy] of [rig.cheekL, rig.cheekR]) out.push(['ell', cx, cy, rx * 0.8, ry * 0.35, rig.blush, { in: [rig.lid, ...skinish(rig)] }]);
  }

  // ojos
  const eyes: [number, number, number][] = [
    [rig.eyeL[0], rig.eyeL[1], -1],
    [rig.eyeR[0], rig.eyeR[1], 1],
  ];
  if (rig.eyeStyle === 'button') {
    eyes.forEach(([cx, cy], i) => {
      const col = rig.buttons?.[i] ?? rig.lash;
      out.push(['ell', cx, cy, rx, ry, col, { olo: rig.lash, sh: 1 }]);
      const hole = rig.buttonHole ?? rig.lash;
      const d = Math.max(1, Math.round(rx * 0.3));
      out.push(['px', [[cx - d - 1, cy - d - 1], [cx + d - 1, cy - d - 1], [cx - d - 1, cy + d - 1], [cx + d - 1, cy + d - 1]], hole]);
      // hilo cruzado
      out.push(['line', cx - d - 1, cy - d - 1, cx + d - 1, cy + d - 1, hole]);
      out.push(['line', cx + d - 1, cy - d - 1, cx - d - 1, cy + d - 1, hole]);
      if (expr === 'asustada') out.push(['arc', cx - 0.5, cy - 0.5, rx + 2, ry + 2, 200, 340, rig.lash]);
      if (expr === 'sospechosa') {
        // "ceja" cosida inclinada: el extremo interior baja
        const [yOut, yIn] = [cy - ry - 3, cy - ry];
        out.push(i === 0 ? ['line', cx - rx, yOut, cx + rx, yIn, rig.lash, { w: 2 }] : ['line', cx - rx, yIn, cx + rx, yOut, rig.lash, { w: 2 }]);
      }
      if (expr === 'feliz') out.push(['arc', cx - 0.5, cy + ry + 2, rx, 2, 200, 340, rig.lash]);
    });
  } else {
    for (const [cx, cy, side] of eyes) {
      if (blink && sp.eye !== 'happy') {
        out.push(['arc', cx, cy - 1, rx, ry * 0.45, 15, 165, rig.lash, { w: 2 }]);
        out.push(['line', cx + side * rx, cy - 1, cx + side * (rx + 2), cy - 2, rig.lash]);
        continue;
      }
      if (sp.eye === 'happy') {
        out.push(['arc', cx, cy + 2, rx, ry * 0.8, 195, 345, rig.lash, { w: 2 }]);
        continue;
      }
      const ery = sp.eye === 'wide' ? ry * 1.15 : ry;
      const erx = sp.eye === 'wide' ? rx * 1.1 : rx;
      const white = rig.white ?? 'w';
      out.push(['ell', cx, cy, erx, ery, white]);
      const irisR = sp.eye === 'wide' ? 0.5 : 0.72;
      const gx = sp.gaze[0];
      const gy = sp.gaze[1];
      const iris = rig.iris ?? `${rig.lash}`;
      out.push(['ell', cx + gx, cy + gy + 1, erx * irisR, ery * (sp.eye === 'wide' ? 0.55 : 0.8), iris, { in: [white], sh: [0, 2] }]);
      const irisKeys = iris.split('/');
      out.push(['ell', cx + gx, cy + gy + 1.5, erx * irisR * 0.45, ery * 0.35, rig.pupil ?? rig.lash, { in: irisKeys }]);
      // brillos
      out.push(['px', [[Math.round(cx + gx - erx * 0.35), Math.round(cy + gy - ery * 0.25)], [Math.round(cx + gx - erx * 0.35) + 1, Math.round(cy + gy - ery * 0.25)], [Math.round(cx + gx - erx * 0.35), Math.round(cy + gy - ery * 0.25) + 1]], white, { in: [...irisKeys, rig.pupil ?? rig.lash] }]);
      out.push(['px', [[Math.round(cx + gx + erx * 0.3), Math.round(cy + gy + ery * 0.45)]], white, { in: [...irisKeys, rig.pupil ?? rig.lash] }]);
      if (sp.eye === 'half') {
        // párpado caído: tapa la parte de arriba con piel
        out.push(['rect', cx - erx - 1, cy - ery - 1, erx * 2 + 2, ery * 0.9, rig.lid, { in: [white, ...irisKeys, rig.pupil ?? rig.lash] }]);
        out.push(['line', cx - erx - 1, Math.round(cy - ery * 0.15), cx + erx, Math.round(cy - ery * 0.15), rig.lash, { w: 2 }]);
      } else {
        // párpado superior y pestaña exterior
        out.push(['arc', cx, cy + 0.5, erx + 0.5, ery + 0.5, 195, 345, rig.lash, { w: 2 }]);
        out.push(['line', cx + side * (erx - 0.5), cy - ery * 0.45, cx + side * (erx + 2), cy - ery * 0.8, rig.lash]);
      }
      if (sp.eye === 'wide') out.push(['arc', cx, cy, erx + 0.5, ery + 0.5, 30, 150, rig.lash]);
    }
  }

  // cejas
  if (rig.brow) {
    const bw = rig.browW ?? rx * 1.8;
    const by = (rig.browDy ?? -(ry + 4)) + sp.brows.dy;
    eyes.forEach(([cx, cy, side], i) => {
      const extra = i === 0 ? (sp.brows.leftDy ?? 0) : (sp.brows.rightDy ?? 0);
      const y = cy + by + extra;
      const innerX = cx - side * (bw / 2);
      const outerX = cx + side * (bw / 2);
      out.push(['line', innerX, y + sp.brows.inner, outerX, y - sp.brows.inner * 0.5, rig.brow!, { w: 2 }]);
    });
  }

  // boca
  out.push(...mouthShapes(rig, sp, mouthFrame));

  if (sp.sweat && rig.sweat) {
    const [x, y] = [rig.eyeR[0] + rx + 5, rig.eyeR[1] - ry - 4];
    out.push(['poly', [[x, y - 3], [x + 2.5, y + 2], [x - 2.5, y + 2]], rig.sweat]);
    out.push(['ell', x, y + 2, 2.5, 2.5, rig.sweat]);
    out.push(['px', [[x - 1, y + 1]], rig.white ?? 'w']);
  }
  return out;
}

function skinish(rig: Rig): string[] {
  return [rig.lid];
}

function mouthShapes(rig: Rig, sp: ExprSpec, f: MouthFrame): Shape[] {
  const s = rig.ms ?? 1;
  const [mx0, my] = rig.mouth;
  const mx = mx0 + (sp.mouthDx ?? 0);
  const L = rig.lipLine;
  const I = rig.mouthIn;
  const T = rig.tongue ?? I;
  const out: Shape[] = [];
  if (rig.mouthStyle === 'stitch') {
    // boca cosida en zigzag; al hablar se abre una rendija oscura detrás de las puntadas
    const w = Math.round(6 * s);
    const curve = sp.mouth === 'smile' ? -1 : sp.mouth === 'smirk' ? 0.5 : 0;
    if (f > 0 || sp.mouth === 'o') out.push(['ell', mx, my, w + 1, f === 2 || sp.mouth === 'o' ? 3 * s : 2 * s, I]);
    const pts: number[][] = [];
    for (let i = -w; i <= w; i += 2) {
      const bend = curve * ((i * i) / (w * w)) * 3;
      pts.push([mx + i, my - 1 + bend + (sp.mouth === 'smirk' ? (i * 0.25) : 0)]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      out.push(['line', x1, y1 + (i % 2 ? 2 : -1), x2, y2 + (i % 2 ? -1 : 2), L]);
    }
    return out;
  }
  const open = (rx: number, ry: number, dx = 0) => {
    out.push(['ell', mx + dx, my + ry * 0.3, rx, ry, I, { ol: L }]);
    if (rig.tongue) out.push(['ell', mx + dx, my + ry, rx * 0.65, ry * 0.5, T, { in: [I] }]);
  };
  switch (sp.mouth) {
    case 'line':
      if (f === 0) out.push(['line', mx - 3 * s, my, mx + 3 * s, my, L]);
      else open(2.5 * s, f === 1 ? 1.5 * s : 2.5 * s);
      break;
    case 'smile':
      if (f === 0) out.push(['arc', mx, my - 2 * s, 4.5 * s, 3 * s, 25, 155, L, { w: Math.max(1, Math.round(s)) }]);
      else {
        const h = f === 1 ? 2.5 * s : 3.5 * s;
        out.push(['poly', [[mx - 4.5 * s, my - 1], [mx + 4.5 * s, my - 1], [mx + 3 * s, my - 1 + h], [mx - 3 * s, my - 1 + h]], I, { ol: L }]);
        if (rig.teeth) out.push(['rect', mx - 4 * s, my - 1, 8 * s, 1, rig.teeth, { in: [I] }]);
        if (rig.tongue) out.push(['ell', mx, my - 1 + h, 2.5 * s, 1.5 * s, T, { in: [I] }]);
      }
      break;
    case 'small':
      if (f === 0) out.push(['ell', mx, my, 1.5 * s, 1 * s, L]);
      else open(1.8 * s, f === 1 ? 1.5 * s : 2.3 * s);
      break;
    case 'o':
      open(f === 0 ? 1.8 * s : f === 1 ? 2.2 * s : 2.8 * s, f === 0 ? 2.2 * s : f === 1 ? 2.8 * s : 3.5 * s);
      break;
    case 'smirk':
      if (f === 0) {
        out.push(['line', mx - 3 * s, my + 1, mx + 2 * s, my, L]);
        out.push(['line', mx + 2 * s, my, mx + 4 * s, my - 2, L]);
      } else open(2.4 * s, f === 1 ? 1.4 * s : 2.2 * s, 1.5 * s);
      break;
  }
  return out;
}

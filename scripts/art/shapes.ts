/**
 * Rasterizador de formas para retratos y objetos. Cada forma es un arreglo compacto:
 *   ["rect", x, y, w, h, color, opts?]
 *   ["rrect", x, y, w, h, r, color, opts?]
 *   ["ell", cx, cy, rx, ry, color, opts?]
 *   ["poly", [[x, y], ...], color, opts?]
 *   ["line", x1, y1, x2, y2, color, opts?]        opts.w = grosor
 *   ["arc", cx, cy, rx, ry, a0, a1, color, opts?] ángulos en grados, 270 = arriba
 *   ["px", [[x, y], ...], color]
 * color es una clave de paleta o "base/sombra/luz": con tres tonos se sombrea solo, con la luz arriba a la izquierda.
 * opts:
 *   sh: número o [dx, dy]  distancia del sombreado (1 por defecto)
 *   ol: clave              contorno exterior, solo sobre píxeles transparentes
 *   olo: clave             contorno exterior que pinta encima de lo que haya
 *   edge: clave            pinta el borde interior de la forma; sides = "tblr" limita los lados
 *   in: [claves]           solo pinta donde el lienzo ya tiene una de esas claves
 *   clip: true             solo pinta donde el lienzo no es transparente
 *   dither: clave          alterna el color con esta clave en damero
 */
import { type KeyCanvas, get, set } from './canvas';

export type Shape = (string | number | number[][] | ShapeOpts)[];
export interface ShapeOpts {
  sh?: number | [number, number];
  ol?: string;
  olo?: string;
  edge?: string;
  sides?: string;
  in?: string[];
  clip?: boolean;
  w?: number;
  dither?: string;
}

type Mask = Uint8Array;

function maskOf(c: KeyCanvas, s: Shape): { mask: Mask; color: string; opts: ShapeOpts } {
  const mask = new Uint8Array(c.w * c.h);
  const put = (x: number, y: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < c.w && y < c.h) mask[y * c.w + x] = 1;
  };
  const stamp = (x: number, y: number, w: number) => {
    const r = (w - 1) / 2;
    for (let dy = -Math.floor(r); dy <= Math.ceil(r); dy++)
      for (let dx = -Math.floor(r); dx <= Math.ceil(r); dx++) put(x + dx, y + dy);
  };
  const kind = s[0] as string;
  let color = '';
  let opts: ShapeOpts = {};
  const tail = (i: number) => {
    color = s[i] as string;
    opts = (s[i + 1] as ShapeOpts) ?? {};
  };
  switch (kind) {
    case 'rect': {
      const [x, y, w, h] = s.slice(1, 5) as number[];
      tail(5);
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j);
      break;
    }
    case 'rrect': {
      const [x, y, w, h, r] = s.slice(1, 6) as number[];
      tail(6);
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) {
          const cx = i < x + r ? x + r : i >= x + w - r ? x + w - r - 1 : i;
          const cy = j < y + r ? y + r : j >= y + h - r ? y + h - r - 1 : j;
          if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r + 0.5) put(i, j);
        }
      break;
    }
    case 'ell': {
      const [cx, cy, rx, ry] = s.slice(1, 5) as number[];
      tail(5);
      for (let j = Math.floor(cy - ry - 1); j <= cy + ry + 1; j++)
        for (let i = Math.floor(cx - rx - 1); i <= cx + rx + 1; i++) {
          const dx = (i + 0.5 - cx) / rx;
          const dy = (j + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) put(i, j);
        }
      break;
    }
    case 'poly': {
      const pts = s[1] as number[][];
      tail(2);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      for (let j = Math.floor(Math.min(...ys)); j <= Math.max(...ys); j++)
        for (let i = Math.floor(Math.min(...xs)); i <= Math.max(...xs); i++) {
          const px = i + 0.5;
          const py = j + 0.5;
          let inside = false;
          for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
            const [xa, ya] = pts[a];
            const [xb, yb] = pts[b];
            if (ya > py !== yb > py && px < ((xb - xa) * (py - ya)) / (yb - ya) + xa) inside = !inside;
          }
          if (inside) put(i, j);
        }
      break;
    }
    case 'line': {
      const [x1, y1, x2, y2] = s.slice(1, 5) as number[];
      tail(5);
      const w = opts.w ?? 1;
      const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
      for (let t = 0; t <= n; t++) stamp(x1 + ((x2 - x1) * t) / n, y1 + ((y2 - y1) * t) / n, w);
      break;
    }
    case 'arc': {
      const [cx, cy, rx, ry, a0, a1] = s.slice(1, 7) as number[];
      tail(7);
      const w = opts.w ?? 1;
      const steps = Math.max(8, Math.ceil(((Math.abs(a1 - a0) / 360) * 2 * Math.PI * Math.max(rx, ry)) * 2));
      for (let t = 0; t <= steps; t++) {
        const a = ((a0 + ((a1 - a0) * t) / steps) * Math.PI) / 180;
        stamp(cx + rx * Math.cos(a) - 0.5, cy + ry * Math.sin(a) - 0.5, w);
      }
      break;
    }
    case 'px': {
      for (const [x, y] of s[1] as number[][]) put(x, y);
      tail(2);
      break;
    }
    default:
      throw new Error(`Forma desconocida: ${kind}`);
  }
  return { mask, color, opts };
}

export function drawShape(c: KeyCanvas, s: Shape, palette: Record<string, string>) {
  const { mask, color, opts } = maskOf(c, s);
  const tones = color.split('/');
  for (const t of [...tones, opts.ol, opts.olo, opts.edge, opts.dither])
    if (t !== undefined && !palette[t]) throw new Error(`Clave de paleta sin color: "${t}" en ${JSON.stringify(s)}`);
  const W = c.w;
  const inM = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < c.h && mask[y * W + x] === 1;
  const [sdx, sdy] = typeof opts.sh === 'number' ? [opts.sh, opts.sh] : (opts.sh ?? [1, 1]);
  const allowed = (x: number, y: number) => {
    const cur = get(c, x, y);
    if (opts.in) return cur !== null && opts.in.includes(cur);
    if (opts.clip) return cur !== null;
    return true;
  };
  const paint: [number, number, string][] = [];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < W; x++) {
      if (!inM(x, y) || !allowed(x, y)) continue;
      let k = tones[0];
      if (tones.length === 3) {
        if (!inM(x + sdx, y + sdy)) k = tones[1];
        else if (!inM(x - sdx, y - sdy)) k = tones[2];
      } else if (tones.length === 2) {
        if (!inM(x + sdx, y + sdy)) k = tones[1];
      }
      if (opts.dither && (x + y) % 2 === 0) k = opts.dither;
      if (opts.edge) {
        const sides = opts.sides ?? 'tblr';
        const e =
          (sides.includes('t') && !inM(x, y - 1)) ||
          (sides.includes('b') && !inM(x, y + 1)) ||
          (sides.includes('l') && !inM(x - 1, y)) ||
          (sides.includes('r') && !inM(x + 1, y));
        if (e) k = opts.edge;
      }
      paint.push([x, y, k]);
    }
  for (const [x, y, k] of paint) set(c, x, y, k);
  const ol = opts.olo ?? opts.ol;
  if (ol) {
    const over = opts.olo !== undefined;
    const edge: [number, number][] = [];
    for (let y = 0; y < c.h; y++)
      for (let x = 0; x < W; x++) {
        if (inM(x, y)) continue;
        if (inM(x - 1, y) || inM(x + 1, y) || inM(x, y - 1) || inM(x, y + 1)) edge.push([x, y]);
      }
    for (const [x, y] of edge) if (over || get(c, x, y) === null) set(c, x, y, ol);
  }
}

/** Contorno de toda la silueta: pinta los píxeles transparentes vecinos de algo opaco. */
export function silhouette(c: KeyCanvas, key: string) {
  const edge: [number, number][] = [];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      if (get(c, x, y) !== null) continue;
      if (get(c, x - 1, y) !== null || get(c, x + 1, y) !== null || get(c, x, y - 1) !== null || get(c, x, y + 1) !== null)
        edge.push([x, y]);
    }
  for (const [x, y] of edge) set(c, x, y, key);
}

export function drawShapes(c: KeyCanvas, shapes: Shape[], palette: Record<string, string>) {
  for (const s of shapes) drawShape(c, s, palette);
}

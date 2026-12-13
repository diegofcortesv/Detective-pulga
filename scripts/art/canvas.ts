/** Lienzo de claves de paleta. null = transparente. */
export interface KeyCanvas {
  w: number;
  h: number;
  px: (string | null)[];
}

export type Palette = Record<string, string>;

export function makeCanvas(w: number, h: number): KeyCanvas {
  return { w, h, px: new Array<string | null>(w * h).fill(null) };
}

export function get(c: KeyCanvas, x: number, y: number): string | null {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return null;
  return c.px[y * c.w + x];
}

export function set(c: KeyCanvas, x: number, y: number, k: string | null) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.h) return;
  c.px[y * c.w + x] = k;
}

export function fromRows(rows: string[]): KeyCanvas {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const c = makeCanvas(w, h);
  rows.forEach((r, y) => [...r].forEach((ch, x) => set(c, x, y, ch === '.' ? null : ch)));
  return c;
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Color inválido: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Copia el lienzo dentro de un buffer RGBA en (ox, oy). */
export function blit(c: KeyCanvas, pal: Palette, rgba: Uint8Array, stride: number, ox: number, oy: number) {
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const k = c.px[y * c.w + x];
      if (k === null) continue;
      const col = pal[k];
      if (!col) throw new Error(`Clave de paleta sin color: "${k}"`);
      const [r, g, b] = hexToRgb(col);
      const o = ((oy + y) * stride + ox + x) * 4;
      rgba[o] = r;
      rgba[o + 1] = g;
      rgba[o + 2] = b;
      rgba[o + 3] = 255;
    }
}

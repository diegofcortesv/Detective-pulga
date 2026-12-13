/** Empaquetado en estantes: suficiente para atlas de pixel art con frames de tamaños parecidos. */
export interface PackItem {
  key: string;
  w: number;
  h: number;
}
export interface Placed extends PackItem {
  x: number;
  y: number;
}

export function shelfPack(items: PackItem[], maxW = 2048, pad = 2): { placed: Placed[]; w: number; h: number } {
  const sorted = [...items].sort((a, b) => b.h - a.h || b.w - a.w || a.key.localeCompare(b.key));
  const placed: Placed[] = [];
  let x = pad;
  let y = pad;
  let rowH = 0;
  let usedW = 0;
  for (const it of sorted) {
    if (it.w + pad * 2 > maxW) throw new Error(`"${it.key}" es más ancho que el atlas`);
    if (x + it.w + pad > maxW) {
      x = pad;
      y += rowH + pad;
      rowH = 0;
    }
    placed.push({ ...it, x, y });
    x += it.w + pad;
    rowH = Math.max(rowH, it.h);
    usedW = Math.max(usedW, x);
  }
  const pow2 = (n: number) => 2 ** Math.ceil(Math.log2(Math.max(n, 1)));
  return { placed, w: pow2(usedW), h: pow2(y + rowH + pad) };
}

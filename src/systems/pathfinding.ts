/** A* en grilla de 4 direcciones para que Pulguita camine hasta lo que se toca. */
export interface Cell {
  x: number;
  y: number;
}

export class Grid {
  readonly blocked: Uint8Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.blocked = new Uint8Array(w * h);
  }
  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  isFree(x: number, y: number) {
    return this.inside(x, y) && this.blocked[y * this.w + x] === 0;
  }
  block(x: number, y: number, w = 1, h = 1) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.inside(i, j)) this.blocked[j * this.w + i] = 1;
  }
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function findPath(g: Grid, from: Cell, to: Cell): Cell[] | null {
  if (!g.isFree(to.x, to.y) || !g.inside(from.x, from.y)) return null;
  const key = (x: number, y: number) => y * g.w + x;
  const h = (x: number, y: number) => Math.abs(x - to.x) + Math.abs(y - to.y);
  const open: { x: number; y: number; f: number; g: number }[] = [{ x: from.x, y: from.y, f: h(from.x, from.y), g: 0 }];
  const came = new Map<number, number>();
  const cost = new Map<number, number>([[key(from.x, from.y), 0]]);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur.x === to.x && cur.y === to.y) {
      const path: Cell[] = [];
      let k: number | undefined = key(cur.x, cur.y);
      while (k !== undefined) {
        path.unshift({ x: k % g.w, y: Math.floor(k / g.w) });
        k = came.get(k);
      }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!g.isFree(nx, ny)) continue;
      const nk = key(nx, ny);
      const ng = cur.g + 1;
      if (ng < (cost.get(nk) ?? Infinity)) {
        cost.set(nk, ng);
        came.set(nk, key(cur.x, cur.y));
        open.push({ x: nx, y: ny, g: ng, f: ng + h(nx, ny) });
      }
    }
  }
  return null;
}

/** Celda libre más cercana a `target` (búsqueda en anillos), preferida para pararse frente a un objeto. */
export function nearestFree(g: Grid, target: Cell, maxR = 8): Cell | null {
  if (g.isFree(target.x, target.y)) return target;
  for (let r = 1; r <= maxR; r++) {
    let best: Cell | null = null;
    let bestD = Infinity;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = target.x + dx;
        const y = target.y + dy;
        // preferimos quedar debajo del objeto (de frente)
        const d = Math.abs(dx) + Math.abs(dy) + (dy < 0 ? 0.5 : 0);
        if (g.isFree(x, y) && d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    if (best) return best;
  }
  return null;
}

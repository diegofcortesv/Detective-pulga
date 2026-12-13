/**
 * Fracciones para el laboratorio de pociones: tazas de 1/2, 1/4 y 1/8 que se vierten en una probeta hasta una
 * marca. Todo se lleva en octavos para que las sumas sean exactas.
 */
import { type Rng, randInt } from './rng';

export interface Frac {
  n: number;
  d: number;
}

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const simplify = (f: Frac): Frac => {
  const g = gcd(f.n, f.d) || 1;
  return { n: f.n / g, d: f.d / g };
};
export const add = (a: Frac, b: Frac): Frac => simplify({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
export const cmp = (a: Frac, b: Frac) => a.n * b.d - b.n * a.d;
export const eq = (a: Frac, b: Frac) => cmp(a, b) === 0;
export const toEighths = (f: Frac) => (f.n * 8) / f.d;
export const fmt = (f: Frac) => (f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`);
export const ZERO: Frac = { n: 0, d: 1 };
export const ONE: Frac = { n: 1, d: 1 };

/** ¿Se puede llegar exactamente a la meta sumando tazas (cada una se puede usar las veces que quiera)? */
export function reachable(target: Frac, cups: Frac[]): boolean {
  const goal = toEighths(target);
  if (!Number.isInteger(goal)) return false;
  const sizes = cups.map(toEighths);
  const ok = [true];
  for (let v = 1; v <= goal; v++) ok[v] = sizes.some((s) => s <= v && ok[v - s]);
  return !!ok[goal];
}

/** Menor número de tazas para llegar a la meta (para dar más cristales a quien lo hace con pocas). */
export function minCups(target: Frac, cups: Frac[]): number {
  const goal = toEighths(target);
  const sizes = cups.map(toEighths);
  const best: number[] = [0];
  for (let v = 1; v <= goal; v++) {
    best[v] = Infinity;
    for (const s of sizes) if (s <= v) best[v] = Math.min(best[v], best[v - s] + 1);
  }
  return best[goal];
}

export interface PotionRecipe {
  level: number;
  target: Frac;
  cups: Frac[];
}

const HALF: Frac = { n: 1, d: 2 };
const QUARTER: Frac = { n: 1, d: 4 };
const EIGHTH: Frac = { n: 1, d: 8 };

/**
 * Nivel 1: medios y cuartos (meta 3/4 o 1/4). Nivel 2: octavos con las tres tazas. Nivel 3: octavos sin la taza
 * de 1/4, así hay que combinar más. La meta siempre es alcanzable y menor que la probeta llena.
 */
export function generatePotion(rng: Rng, level: number, avoid?: Frac): PotionRecipe {
  const lv = Math.max(1, Math.min(3, Math.round(level)));
  const pools: Record<number, { targets: Frac[]; cups: Frac[] }> = {
    1: { targets: [{ n: 3, d: 4 }, { n: 1, d: 4 }], cups: [HALF, QUARTER] },
    2: { targets: [{ n: 3, d: 8 }, { n: 5, d: 8 }, { n: 7, d: 8 }, { n: 3, d: 4 }], cups: [HALF, QUARTER, EIGHTH] },
    3: { targets: [{ n: 3, d: 4 }, { n: 5, d: 8 }, { n: 7, d: 8 }, { n: 3, d: 8 }], cups: [HALF, EIGHTH] },
  };
  const pool = pools[lv];
  const options = pool.targets.filter((t) => !avoid || !eq(t, avoid));
  const target = options[randInt(rng, 0, options.length - 1)];
  return { level: lv, target, cups: pool.cups };
}

/** Resultado de verter una taza: nuevo nivel y si se rebosó la probeta (más de 1). */
export function pour(level: Frac, cup: Frac): { level: Frac; overflow: boolean } {
  const next = add(level, cup);
  return { level: next, overflow: cmp(next, ONE) > 0 };
}

/**
 * Reglas numéricas para la puntería del laboratorio: sombras con números y una regla ("múltiplos de 6",
 * "el resultado de 7 × 8"). Se acierta tocando las sombras que cumplen la regla.
 */
import { type Rng, randInt, shuffle } from './rng';

export type Rule = { kind: 'multiplo'; k: number } | { kind: 'producto'; a: number; b: number };

export interface Wave {
  /** Reglas en orden: una para "múltiplos", varias seguidas para "productos". */
  rules: Rule[];
  numbers: number[];
}

export const matches = (rule: Rule, n: number) => (rule.kind === 'multiplo' ? n > 0 && n % rule.k === 0 : n === rule.a * rule.b);

/** Cuántas sombras de la oleada cumplen la regla: todas deben caer para pasar de regla. */
export const targetsLeft = (rule: Rule, numbers: number[]) => numbers.filter((n) => matches(rule, n)).length;

/** Multiplicador de combo: sube cada 3 aciertos seguidos, hasta x4. */
export const comboMultiplier = (combo: number) => Math.min(4, 1 + Math.floor(combo / 3));

const MULTIPLES: Record<number, number[]> = { 1: [2, 5, 10], 2: [3, 4, 5], 3: [4, 6, 7], 4: [6, 7, 8, 9], 5: [7, 8, 9, 12] };
const PRODUCTS: Record<number, [number, number]> = { 1: [2, 5], 2: [2, 6], 3: [3, 8], 4: [4, 9], 5: [6, 9] };
const lv = (level: number) => Math.max(1, Math.min(5, Math.round(level)));

/** Múltiplos: 3 a 4 que sí y 4 a 5 parecidos que no (vecinos de un múltiplo, nunca múltiplos). */
export function multipleWave(rng: Rng, level: number, avoidK?: number): Wave {
  const opts = MULTIPLES[lv(level)].filter((k) => k !== avoidK);
  const k = opts[randInt(rng, 0, opts.length - 1)];
  const hits = new Set<number>();
  const want = randInt(rng, 3, 4);
  while (hits.size < want) hits.add(k * randInt(rng, 1, 10));
  const misses = new Set<number>();
  const wantMiss = randInt(rng, 4, 5);
  let guard = 0;
  while (misses.size < wantMiss && guard++ < 200) {
    const n = k * randInt(rng, 1, 10) + (rng() < 0.5 ? -1 : 1) * randInt(rng, 1, Math.max(1, Math.floor(k / 2)));
    if (n > 0 && n % k !== 0) misses.add(n);
  }
  return { rules: [{ kind: 'multiplo', k }], numbers: shuffle(rng, [...hits, ...misses]) };
}

/** Productos: tres cuentas seguidas; en pantalla están sus resultados y resultados de cuentas vecinas. */
export function productWave(rng: Rng, level: number): Wave {
  const [lo, hi] = PRODUCTS[lv(level)];
  const rules: Rule[] = [];
  const answers = new Set<number>();
  let guard = 0;
  while (rules.length < 3 && guard++ < 200) {
    const a = randInt(rng, lo, hi);
    const b = randInt(rng, 2, hi);
    if (answers.has(a * b)) continue;
    answers.add(a * b);
    rules.push({ kind: 'producto', a, b });
  }
  const misses = new Set<number>();
  for (const r of rules) if (r.kind === 'producto') for (const n of [r.a * (r.b + 1), (r.a + 1) * r.b, r.a + r.b, r.a * r.b + 1]) if (!answers.has(n)) misses.add(n);
  const extra = shuffle(rng, [...misses]).slice(0, 5);
  return { rules, numbers: shuffle(rng, [...answers, ...extra]) };
}

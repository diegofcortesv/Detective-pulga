/**
 * Generadores de problemas por tema y nivel (1 a 5). Cada problema trae la respuesta, opciones para fichas
 * grandes y datos para la pista visual (agrupar objetos). Fracciones, patrones y lógica llegan en el hito 2.
 */
import { type Rng, randInt, shuffle } from './rng';

export type Topic = 'multiplicacion' | 'division';
export const TOPICS: Topic[] = ['multiplicacion', 'division'];
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 5;

export interface Problem {
  topic: Topic;
  level: number;
  /** Texto corto de la operación, p. ej. "3 × 4" o "24 ÷ 8". */
  expr: string;
  a: number;
  b: number;
  answer: number;
  /** Opciones para elegir (incluye la respuesta), ya mezcladas. */
  options: number[];
  /** Pista visual: `groups` grupos de `per` objetos. */
  visual: { groups: number; per: number };
}

/** Rangos de factores por nivel: [aMin, aMax, bMin, bMax]. */
const FACTORS: Record<number, [number, number, number, number]> = {
  1: [2, 3, 2, 5],
  2: [2, 5, 2, 5],
  3: [2, 6, 2, 9],
  4: [3, 9, 3, 9],
  5: [6, 12, 3, 9],
};

export const clampLevel = (l: number) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(l)));

export function distractors(rng: Rng, answer: number, a: number, b: number, count: number): number[] {
  const cands = new Set<number>([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, a + b, answer + 1, answer - 1, answer + 2, answer + 10, answer - 10]);
  const pool = shuffle(rng, [...cands].filter((n) => n > 0 && n !== answer));
  // las opciones "parecidas" (un grupo de más o de menos) primero: enseñan más que un número al azar
  const near = pool.filter((n) => n === a * (b + 1) || n === a * (b - 1) || n === (a + 1) * b || n === (a - 1) * b);
  const rest = pool.filter((n) => !near.includes(n));
  const out = [...near.slice(0, 1), ...rest, ...near.slice(1)].slice(0, count);
  let k = 3;
  while (out.length < count) {
    const n = answer + k++;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

export function generateProblem(rng: Rng, topic: Topic, level: number, optionCount = 3): Problem {
  const lv = clampLevel(level);
  const [aMin, aMax, bMin, bMax] = FACTORS[lv];
  const a = randInt(rng, aMin, aMax);
  const b = randInt(rng, bMin, bMax);
  if (topic === 'multiplicacion') {
    const answer = a * b;
    return { topic, level: lv, expr: `${a} × ${b}`, a, b, answer, options: shuffle(rng, [answer, ...distractors(rng, answer, a, b, optionCount - 1)]), visual: { groups: a, per: b } };
  }
  // división exacta: (a × b) ÷ a = b
  const dividend = a * b;
  const answer = b;
  const opts = new Set<number>([answer]);
  for (const d of shuffle(rng, [b + 1, b - 1, b + 2, a, b * 2, b - 2])) if (d > 0 && opts.size < optionCount) opts.add(d);
  let k = 3;
  while (opts.size < optionCount) opts.add(answer + k++);
  return { topic, level: lv, expr: `${dividend} ÷ ${a}`, a: dividend, b: a, answer, options: shuffle(rng, [...opts]), visual: { groups: a, per: b } };
}

/** Problema cuya respuesta queda en [min, max]; sirve para claves de cifrado. */
export function generateInRange(rng: Rng, topic: Topic, level: number, min: number, max: number): Problem {
  for (let i = 0; i < 200; i++) {
    const p = generateProblem(rng, topic, level);
    if (p.answer >= min && p.answer <= max) return p;
  }
  // respaldo determinista (no debería ocurrir con rangos razonables)
  const answer = Math.max(min, Math.min(max, 3));
  return { topic: 'division', level, expr: `${answer * 2} ÷ 2`, a: answer * 2, b: 2, answer, options: [answer], visual: { groups: 2, per: answer } };
}

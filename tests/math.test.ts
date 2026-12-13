import { describe, expect, it } from 'vitest';
import { makeRng } from '../src/systems/math/rng';
import { generateInRange, generateProblem, TOPICS } from '../src/systems/math/generators';
import { AdaptiveMath, fastThresholdMs } from '../src/systems/math/adaptive';

describe('generadores', () => {
  it('las respuestas son correctas y están entre las opciones, sin repetir', () => {
    const rng = makeRng(42);
    for (const topic of TOPICS)
      for (let level = 1; level <= 5; level++)
        for (let i = 0; i < 200; i++) {
          const p = generateProblem(rng, topic, level);
          if (topic === 'multiplicacion') expect(p.answer).toBe(p.a * p.b);
          else {
            expect(p.a % p.b).toBe(0);
            expect(p.answer).toBe(p.a / p.b);
          }
          expect(p.options).toContain(p.answer);
          expect(new Set(p.options).size).toBe(p.options.length);
          expect(p.options.every((o) => o > 0)).toBe(true);
          expect(p.options.length).toBe(3);
        }
  });

  it('el nivel 1 es pequeño y el 5 es más grande', () => {
    const rng = makeRng(1);
    const avg = (lv: number) => {
      let s = 0;
      for (let i = 0; i < 300; i++) s += generateProblem(rng, 'multiplicacion', lv).answer;
      return s / 300;
    };
    expect(avg(1)).toBeLessThan(12);
    expect(avg(5)).toBeGreaterThan(40);
  });

  it('es reproducible con la misma semilla', () => {
    expect(generateProblem(makeRng(7), 'division', 3)).toEqual(generateProblem(makeRng(7), 'division', 3));
  });

  it('genera claves dentro de un rango', () => {
    const rng = makeRng(3);
    for (let i = 0; i < 100; i++) {
      const p = generateInRange(rng, 'division', 3, 2, 9);
      expect(p.answer).toBeGreaterThanOrEqual(2);
      expect(p.answer).toBeLessThanOrEqual(9);
    }
  });
});

describe('dificultad adaptativa', () => {
  it('sube tras dos aciertos rápidos y baja tras dos fallos, ofreciendo pista', () => {
    const m = new AdaptiveMath({});
    expect(m.level('multiplicacion')).toBe(1);
    m.record('multiplicacion', true, 1000);
    expect(m.record('multiplicacion', true, 1000).levelUp).toBe(true);
    expect(m.level('multiplicacion')).toBe(2);
    expect(m.record('multiplicacion', false, 5000).offerHint).toBe(false);
    const r = m.record('multiplicacion', false, 5000);
    expect(r).toEqual({ levelUp: false, levelDown: true, offerHint: true });
    expect(m.level('multiplicacion')).toBe(1);
  });

  it('un acierto lento no sube de nivel', () => {
    const m = new AdaptiveMath({});
    m.record('division', true, fastThresholdMs(1) + 1);
    m.record('division', true, fastThresholdMs(1) + 1);
    expect(m.level('division')).toBe(1);
  });

  it('nunca baja de 1 pero igual ofrece la pista', () => {
    const m = new AdaptiveMath({});
    m.record('division', false, 1);
    expect(m.record('division', false, 1)).toEqual({ levelUp: false, levelDown: false, offerHint: true });
  });
});

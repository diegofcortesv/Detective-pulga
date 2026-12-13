import { describe, expect, it } from 'vitest';
import { comboMultiplier, matches, multipleWave, productWave, targetsLeft } from '../src/systems/math/rules';
import { makeRng } from '../src/systems/math/rng';

describe('reglas de puntería', () => {
  it('reconoce múltiplos y productos', () => {
    expect(matches({ kind: 'multiplo', k: 6 }, 18)).toBe(true);
    expect(matches({ kind: 'multiplo', k: 6 }, 20)).toBe(false);
    expect(matches({ kind: 'producto', a: 7, b: 8 }, 56)).toBe(true);
    expect(matches({ kind: 'producto', a: 7, b: 8 }, 54)).toBe(false);
  });
  it('el combo multiplica cada 3 aciertos, hasta x4', () => {
    expect([0, 2, 3, 5, 6, 9, 30].map(comboMultiplier)).toEqual([1, 1, 2, 2, 3, 4, 4]);
  });
  it('las oleadas de múltiplos tienen aciertos y trampas, sin repetir', () => {
    const rng = makeRng(11);
    for (let level = 1; level <= 5; level++)
      for (let i = 0; i < 40; i++) {
        const w = multipleWave(rng, level);
        const r = w.rules[0];
        const hits = targetsLeft(r, w.numbers);
        expect(hits).toBeGreaterThanOrEqual(3);
        expect(w.numbers.length - hits).toBeGreaterThanOrEqual(3);
        expect(new Set(w.numbers).size).toBe(w.numbers.length);
        expect(w.numbers.every((n) => n > 0)).toBe(true);
      }
  });
  it('no repite la regla anterior', () => {
    const rng = makeRng(5);
    for (let i = 0; i < 30; i++) expect((multipleWave(rng, 1, 5).rules[0] as { k: number }).k).not.toBe(5);
  });
  it('las oleadas de productos traen tres cuentas con un solo resultado cada una', () => {
    const rng = makeRng(9);
    for (let level = 1; level <= 5; level++)
      for (let i = 0; i < 40; i++) {
        const w = productWave(rng, level);
        expect(w.rules).toHaveLength(3);
        for (const r of w.rules) expect(targetsLeft(r, w.numbers)).toBe(1);
        expect(new Set(w.numbers).size).toBe(w.numbers.length);
      }
  });
});

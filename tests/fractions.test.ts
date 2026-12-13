import { describe, expect, it } from 'vitest';
import { add, cmp, eq, fmt, generatePotion, minCups, pour, reachable, simplify, toEighths, ZERO } from '../src/systems/math/fractions';
import { makeRng } from '../src/systems/math/rng';

const f = (n: number, d: number) => ({ n, d });

describe('fracciones', () => {
  it('suma y simplifica', () => {
    expect(add(f(1, 2), f(1, 4))).toEqual(f(3, 4));
    expect(add(f(1, 8), f(1, 8))).toEqual(f(1, 4));
    expect(simplify(f(6, 8))).toEqual(f(3, 4));
    expect(fmt(simplify(f(4, 8)))).toBe('1/2');
    expect(fmt(add(f(1, 2), f(1, 2)))).toBe('1');
  });
  it('compara', () => {
    expect(cmp(f(3, 4), f(5, 8))).toBeGreaterThan(0);
    expect(eq(f(2, 4), f(4, 8))).toBe(true);
    expect(toEighths(f(3, 4))).toBe(6);
  });
  it('alcanzable y mínimo de tazas', () => {
    expect(reachable(f(3, 4), [f(1, 2), f(1, 4)])).toBe(true);
    expect(reachable(f(3, 8), [f(1, 2), f(1, 4)])).toBe(false);
    expect(minCups(f(3, 4), [f(1, 2), f(1, 4), f(1, 8)])).toBe(2);
    expect(minCups(f(3, 4), [f(1, 2), f(1, 8)])).toBe(3);
  });
  it('verter avisa si rebosa', () => {
    expect(pour(ZERO, f(1, 2))).toEqual({ level: f(1, 2), overflow: false });
    expect(pour(f(3, 4), f(1, 2)).overflow).toBe(true);
    expect(pour(f(1, 2), f(1, 2)).overflow).toBe(false);
  });
  it('las recetas siempre se pueden preparar en todos los niveles', () => {
    const rng = makeRng(7);
    for (let lv = 0; lv <= 4; lv++)
      for (let i = 0; i < 50; i++) {
        const r = generatePotion(rng, lv);
        expect(reachable(r.target, r.cups)).toBe(true);
        expect(cmp(r.target, f(1, 1))).toBeLessThan(0);
      }
  });
  it('evita repetir la receta anterior', () => {
    const rng = makeRng(3);
    for (let i = 0; i < 30; i++) expect(eq(generatePotion(rng, 2, f(5, 8)).target, f(5, 8))).toBe(false);
  });
});

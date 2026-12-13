import { describe, expect, it } from 'vitest';
import { beamLength, charge, clockHour, drain, inCone, NIGHT_MS } from '../src/systems/night';

describe('linterna', () => {
  const o = { x: 0, y: 0 };
  it('detecta puntos dentro y fuera del cono', () => {
    expect(inCone(o, 0, 100, 0.4, { x: 50, y: 5 })).toBe(true);
    expect(inCone(o, 0, 100, 0.4, { x: 150, y: 0 })).toBe(false);
    expect(inCone(o, 0, 100, 0.4, { x: 0, y: 50 })).toBe(false);
    expect(inCone(o, Math.PI, 100, 0.4, { x: -50, y: 1 })).toBe(true);
  });
  it('maneja el salto de ángulo en ±π', () => {
    expect(inCone(o, Math.PI - 0.05, 100, 0.2, { x: -50, y: -3 })).toBe(true);
  });
  it('el reloj va de 12 a 6', () => {
    expect(clockHour(0)).toBe(12);
    expect(clockHour(NIGHT_MS / 6 + 1)).toBe(1);
    expect(clockHour(NIGHT_MS)).toBe(6);
    expect(clockHour(NIGHT_MS * 2)).toBe(6);
  });
  it('la batería baja, carga y no se sale del rango', () => {
    expect(drain(1, 10_000)).toBe(0);
    expect(drain(100, 1000)).toBeLessThan(100);
    expect(charge(90)).toBe(100);
    expect(beamLength(0)).toBeLessThan(beamLength(10));
    expect(beamLength(100)).toBe(beamLength(60));
  });
});

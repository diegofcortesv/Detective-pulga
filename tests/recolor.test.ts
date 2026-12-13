import { describe, expect, it } from 'vitest';
import { hslToRgb, inHueRange, recolorPixel, rgbToHsl } from '../scripts/art/recolor';

describe('recoloreado del paquete', () => {
  it('RGB -> HSL -> RGB es estable', () => {
    const cs: [number, number, number][] = [[255, 0, 0], [12, 200, 90], [240, 230, 160], [30, 30, 30]];
    for (const c of cs) {
      const [h, s, l] = rgbToHsl(...c);
      const back = hslToRgb(h, s, l);
      back.forEach((v, i) => expect(Math.abs(v - c[i])).toBeLessThanOrEqual(1));
    }
  });
  it('rango de matiz que da la vuelta por 0', () => {
    expect(inHueRange(350, [330, 25])).toBe(true);
    expect(inHueRange(10, [330, 25])).toBe(true);
    expect(inHueRange(100, [330, 25])).toBe(false);
  });
  it('cambia el matiz solo en el rango y respeta la luminosidad', () => {
    const [r, g, b] = recolorPixel(240, 230, 160, [{ from: [20, 80], to: 322 }]);
    const [h, , l] = rgbToHsl(r, g, b);
    expect(Math.round(h)).toBeGreaterThan(315);
    expect(Math.abs(l - rgbToHsl(240, 230, 160)[2])).toBeLessThan(0.01);
    expect(recolorPixel(20, 120, 240, [{ from: [20, 80], to: 322 }])).toEqual([20, 120, 240]);
  });
  it('no tiñe grises salvo con regla de círculo completo, y aplica luz', () => {
    expect(recolorPixel(128, 128, 128, [{ from: [0, 60], to: 300 }])).toEqual([128, 128, 128]);
    const [, s] = rgbToHsl(...recolorPixel(128, 128, 128, [{ from: [0, 360], to: 268, sat: 0.3 }]));
    expect(s).toBeGreaterThan(0.2);
    const l1 = rgbToHsl(...recolorPixel(160, 80, 40, [{ from: [0, 60], to: 345, light: 0.2 }]))[2];
    expect(l1).toBeGreaterThan(rgbToHsl(160, 80, 40)[2] + 0.15);
  });
});

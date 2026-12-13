/** Conversión RGB <-> HSL y recoloreado por rango de matiz (lógica pura, con pruebas). */
export interface RecolorRule {
  /** Rango de matiz en grados [desde, hasta]; si desde > hasta, el rango da la vuelta por 0 (p. ej. [330, 25]). */
  from: [number, number];
  to: number;
  /** Saturación fija (0..1). Sin ella se conserva la original. */
  sat?: number;
  /** Desplazamiento de luminosidad (-1..1). */
  light?: number;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(hue(h + 1 / 3) * 255), Math.round(hue(h) * 255), Math.round(hue(h - 1 / 3) * 255)];
}

export const inHueRange = (h: number, [a, b]: [number, number]) => (a <= b ? h >= a && h <= b : h >= a || h <= b);

/** Recolorea un píxel. Los grises casi puros no se tocan salvo que la regla cubra todo el círculo. */
export function recolorPixel(r: number, g: number, b: number, rules: RecolorRule[]): [number, number, number] {
  const [h, s, l] = rgbToHsl(r, g, b);
  for (const rule of rules) {
    const all = rule.from[0] === 0 && rule.from[1] === 360;
    if (!all && s < 0.08) continue;
    if (!all && !inHueRange(h, rule.from)) continue;
    return hslToRgb(rule.to, rule.sat ?? s, Math.min(1, Math.max(0, l + (rule.light ?? 0))));
  }
  return [r, g, b];
}

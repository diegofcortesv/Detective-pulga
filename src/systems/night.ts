/** Reglas puras del minijuego de la linterna (probadas con Vitest). */

export const NIGHT_MS = 90_000;
export const HOURS = 6;
export const DRAIN_PER_S = 2.4;
export const CHARGE = 35;

export interface Pt {
  x: number;
  y: number;
}

/** ¿El punto está dentro del cono de luz? */
export function inCone(origin: Pt, angle: number, length: number, halfAngle: number, p: Pt): boolean {
  const dx = p.x - origin.x;
  const dy = p.y - origin.y;
  const d = Math.hypot(dx, dy);
  if (d > length) return false;
  if (d < 1) return true;
  let diff = Math.atan2(dy, dx) - angle;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.abs(diff) <= halfAngle;
}

/** Hora del reloj de la noche: 12:00 al empezar, 6:00 al final. */
export function clockHour(elapsedMs: number, totalMs = NIGHT_MS): number {
  const h = Math.min(HOURS, Math.floor((elapsedMs / totalMs) * HOURS));
  return h === 0 ? 12 : h;
}

export const drain = (battery: number, dtMs: number) => Math.max(0, battery - (DRAIN_PER_S * dtMs) / 1000);
export const charge = (battery: number, n = CHARGE) => Math.min(100, battery + n);

/** Largo del haz: se acorta con poca batería y queda un hilito de luz al llegar a 0. */
export const beamLength = (battery: number) => (battery <= 0 ? 70 : 150 + Math.min(1, battery / 60) * 130);

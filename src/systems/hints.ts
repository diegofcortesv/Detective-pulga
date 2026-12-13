/**
 * Pistas progresivas de Lumi. Según el estado del caso se decide la meta actual (qué objeto importa).
 * Si la jugadora no avanza: nivel 1, el cuerno brilla y apunta sutilmente; nivel 2, Lumi comenta algo;
 * nivel 3, Lumi da la pista directa. Tocar a Lumi pide el siguiente nivel en el acto.
 */
import type { DialogueContext } from './dialogue/types';

export interface Goal {
  id: string;
  /** Id del objeto o testigo al que apunta el cuerno. */
  target: string;
}

export function currentGoal(s: DialogueContext): Goal | null {
  if (!s.flag('vitrina_vista')) return { id: 'vitrina', target: 'vitrina' };
  if (!s.flag('reloj_visto')) return { id: 'reloj', target: 'reloj' };
  for (const w of ['bruno', 'nora', 'teo']) if (!s.flag(`hablo_${w}`)) return { id: 'testigos', target: w };
  if (!s.flag('bruno_confeso')) return { id: 'acusar', target: 'bruno' };
  if (!s.hasItem('postit')) return { id: 'postit', target: 'postit' };
  if (!s.flag('terminal_resuelta')) return { id: 'pc', target: 'pc' };
  if (!s.flag('laboratorio_resuelto')) return { id: 'piano', target: 'piano' };
  if (!s.flag('noche_superada')) return { id: 'puerta', target: 'puerta' };
  return null;
}

export const HINT_DELAYS_MS = [15000, 30000, 45000];

export class HintClock {
  idleMs = 0;
  level = 0;
  private goalId: string | null = null;

  /** Avanza el reloj. Devuelve el nivel actual (0 = sin pista). */
  update(dtMs: number, goal: Goal | null): number {
    const id = goal?.id ?? null;
    if (id !== this.goalId) {
      this.goalId = id;
      this.reset();
    }
    if (!goal) return 0;
    this.idleMs += dtMs;
    const byTime = HINT_DELAYS_MS.filter((d) => this.idleMs >= d).length;
    this.level = Math.max(this.level, byTime);
    return this.level;
  }

  /** La jugadora tocó a Lumi: sube un nivel (máximo 3). */
  ask(): number {
    this.level = Math.min(3, this.level + 1);
    this.idleMs = Math.max(this.idleMs, HINT_DELAYS_MS[this.level - 1] ?? 0);
    return this.level;
  }

  /** Hubo progreso o interacción útil: vuelve a esperar. */
  reset() {
    this.idleMs = 0;
    this.level = 0;
  }
}

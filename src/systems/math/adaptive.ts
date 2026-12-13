/**
 * Dificultad adaptativa por tema: registra aciertos y tiempo. Dos aciertos rápidos seguidos suben un nivel;
 * dos fallos seguidos bajan un nivel y piden que Lumi ofrezca una pista visual.
 */
import { MAX_LEVEL, MIN_LEVEL, type Topic } from './generators';

/** Temas que se miden: los de los generadores más fracciones (pociones) y reglas numéricas (puntería). */
export type SkillTopic = Topic | 'fracciones' | 'reglas';

export interface TopicState {
  level: number;
  correct: number;
  total: number;
  fastStreak: number;
  failStreak: number;
  /** Tiempo medio de los aciertos, en ms. */
  avgMs: number;
}

export interface RecordResult {
  levelUp: boolean;
  levelDown: boolean;
  /** Mostrar la pista visual (agrupar objetos) la próxima vez. */
  offerHint: boolean;
}

/** Un acierto es "rápido" si tarda menos que esto (más margen en niveles altos). */
export const fastThresholdMs = (level: number) => 4000 + level * 1500;

export const newTopicState = (level = 1): TopicState => ({ level, correct: 0, total: 0, fastStreak: 0, failStreak: 0, avgMs: 0 });

export class AdaptiveMath {
  constructor(private readonly state: Record<string, TopicState>) {}

  get(topic: SkillTopic): TopicState {
    return (this.state[topic] ??= newTopicState());
  }

  level(topic: SkillTopic): number {
    return this.get(topic).level;
  }

  record(topic: SkillTopic, ok: boolean, ms: number): RecordResult {
    const s = this.get(topic);
    const res: RecordResult = { levelUp: false, levelDown: false, offerHint: false };
    s.total++;
    if (ok) {
      s.correct++;
      s.avgMs = s.avgMs ? Math.round(s.avgMs * 0.7 + ms * 0.3) : Math.round(ms);
      s.failStreak = 0;
      s.fastStreak = ms < fastThresholdMs(s.level) ? s.fastStreak + 1 : 0;
      if (s.fastStreak >= 2 && s.level < MAX_LEVEL) {
        s.level++;
        s.fastStreak = 0;
        res.levelUp = true;
      }
    } else {
      s.fastStreak = 0;
      s.failStreak++;
      if (s.failStreak >= 2) {
        s.failStreak = 0;
        res.offerHint = true;
        if (s.level > MIN_LEVEL) {
          s.level--;
          res.levelDown = true;
        }
      }
    }
    return res;
  }
}

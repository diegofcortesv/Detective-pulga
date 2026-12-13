/**
 * Insignias de detective y de hacker. Se calculan a partir del guardado, así no hay que llevar otra lista y
 * nunca se desincronizan con el progreso.
 */
import type { TopicState } from './math/adaptive';

export interface BadgeSource {
  flags: Record<string, boolean>;
  math: Record<string, TopicState>;
  den: { owned: string[] };
}

export interface Badge {
  id: string;
  group: 'detective' | 'hacker';
  atlas: string;
  frame: string;
  earned: (s: BadgeSource) => boolean;
}

const f = (name: string) => (s: BadgeSource) => !!s.flags[name];
export const totalCorrect = (s: BadgeSource) => Object.values(s.math).reduce((n, t) => n + (t?.correct ?? 0), 0);
export const MENTE_RAPIDA = 15;

export const BADGES: Badge[] = [
  { id: 'primera_pista', group: 'detective', atlas: 'props', frame: 'icon_lupa', earned: f('vitrina_vista') },
  { id: 'testigos', group: 'detective', atlas: 'props', frame: 'icon_pregunta', earned: (s) => ['bruno', 'nora', 'teo'].every((w) => s.flags[`hablo_${w}`]) },
  { id: 'te_pille', group: 'detective', atlas: 'props', frame: 'icon_acusar', earned: f('bruno_confeso') },
  { id: 'valiente', group: 'detective', atlas: 'props', frame: 'lampara_luna', earned: f('noche_superada') },
  { id: 'teoria', group: 'detective', atlas: 'props', frame: 'item_hilo', earned: f('teoria_armada') },
  { id: 'caso_cerrado', group: 'detective', atlas: 'props', frame: 'cuerno', earned: f('caso_cerrado') },
  { id: 'cesar', group: 'hacker', atlas: 'props', frame: 'pc_on', earned: f('terminal_resuelta') },
  { id: 'pociones', group: 'hacker', atlas: 'interiors', frame: 'frasco_a', earned: f('pociones_listas') },
  { id: 'punteria', group: 'hacker', atlas: 'props', frame: 'cristal', earned: f('sombras_limpias') },
  { id: 'mente_rapida', group: 'hacker', atlas: 'props', frame: 'icon_engranaje', earned: (s) => totalCorrect(s) >= MENTE_RAPIDA },
  { id: 'decoradora', group: 'hacker', atlas: 'props', frame: 'icon_casa', earned: (s) => s.den.owned.length >= 3 },
];

export const earnedBadges = (s: BadgeSource) => BADGES.filter((b) => b.earned(s)).map((b) => b.id);

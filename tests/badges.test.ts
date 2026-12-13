import { describe, expect, it } from 'vitest';
import { BADGES, earnedBadges, MENTE_RAPIDA, type BadgeSource } from '../src/systems/badges';
import { newTopicState } from '../src/systems/math/adaptive';

const src = (flags: string[] = [], correct = 0, owned: string[] = []): BadgeSource => ({
  flags: Object.fromEntries(flags.map((x) => [x, true])),
  math: { multiplicacion: { ...newTopicState(), correct } },
  den: { owned },
});

describe('insignias', () => {
  it('empieza sin insignias', () => {
    expect(earnedBadges(src())).toEqual([]);
  });
  it('se ganan con el progreso del caso', () => {
    expect(earnedBadges(src(['vitrina_vista', 'bruno_confeso']))).toEqual(['primera_pista', 'te_pille']);
    expect(earnedBadges(src(['hablo_bruno', 'hablo_nora']))).not.toContain('testigos');
    expect(earnedBadges(src(['hablo_bruno', 'hablo_nora', 'hablo_teo']))).toContain('testigos');
  });
  it('mente rápida cuenta aciertos de todos los temas, y decoradora tres muebles', () => {
    expect(earnedBadges(src([], MENTE_RAPIDA - 1))).not.toContain('mente_rapida');
    expect(earnedBadges(src([], MENTE_RAPIDA))).toContain('mente_rapida');
    expect(earnedBadges(src([], 0, ['a', 'b', 'c']))).toContain('decoradora');
  });
  it('ids únicos y en los dos grupos', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(BADGES.some((b) => b.group === 'detective') && BADGES.some((b) => b.group === 'hacker')).toBe(true);
  });
});

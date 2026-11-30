import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, type EngagementState } from './rules.ts';
import { viewState } from './view.ts';

const state = (s: Partial<EngagementState>): EngagementState => ({ ...INITIAL_STATE, ...s });

describe('viewState (home and progress screens)', () => {
  it('new player', () => {
    const v = viewState(INITIAL_STATE, '2026-12-01');
    expect(v).toMatchObject({
      xp: 0,
      level: { level: 1, title: 'Débutant', levelStartXp: 0, nextLevelXp: 100 },
      streak: { days: 0, activeToday: false },
      dailyGoal: { correct: 0, target: 20, reached: false },
      sprintRecord: 0,
      sax: { headScale: 1, asleep: false },
    });
    expect(v.medals).toHaveLength(14);
    expect(v.medals.every((m) => !m.earned)).toBe(true);
  });

  it('medal grid: earned and still to win', () => {
    const v = viewState(state({ medals: ['first_step'] }), '2026-12-01');
    expect(v.medals.find((m) => m.id === 'first_step')).toEqual({
      id: 'first_step',
      title: 'Premier pas',
      earned: true,
    });
    expect(v.medals.filter((m) => m.earned)).toHaveLength(1);
  });

  it('daily goal only counts today', () => {
    expect(
      viewState(state({ goalDay: '2026-12-01', goalCorrect: 21 }), '2026-12-01').dailyGoal,
    ).toEqual({
      correct: 21,
      target: 20,
      reached: true,
    });
    expect(
      viewState(state({ goalDay: '2026-11-30', goalCorrect: 21 }), '2026-12-01').dailyGoal.correct,
    ).toBe(0);
  });

  it('streak: kept yesterday, kept with one covered day, lost after', () => {
    const at = (lastActiveDay: string, freezeWeek: string | null = null) =>
      viewState(state({ streak: 5, lastActiveDay, freezeWeek }), '2026-12-03').streak;
    expect(at('2026-12-03')).toEqual({ days: 5, activeToday: true });
    expect(at('2026-12-02')).toEqual({ days: 5, activeToday: false });
    expect(at('2026-12-01')).toEqual({ days: 5, activeToday: false }); // 12-02 can still be covered
    expect(at('2026-12-01', '2026-W49')).toEqual({ days: 0, activeToday: false });
    expect(at('2026-11-30')).toEqual({ days: 0, activeToday: false });
  });

  it('Sax: head +5 % per level, asleep after 3 days without a session', () => {
    expect(viewState(state({ xp: 4500 }), '2026-12-01').sax.headScale).toBe(1.45);
    expect(viewState(state({ xp: 100 }), '2026-12-01').sax.headScale).toBe(1.05);
    expect(viewState(state({ lastActiveDay: '2026-11-28' }), '2026-12-01').sax.asleep).toBe(false);
    expect(viewState(state({ lastActiveDay: '2026-11-27' }), '2026-12-01').sax.asleep).toBe(true);
  });
});

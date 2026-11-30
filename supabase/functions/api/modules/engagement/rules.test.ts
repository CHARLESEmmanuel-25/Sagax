import { describe, expect, it } from 'vitest';
import type { Category, Difficulty } from '@sagax/shared';
import {
  answerXp,
  applySession,
  INITIAL_STATE,
  levelFor,
  MEDALS,
  type EngagementState,
  type SessionInput,
} from './rules.ts';

const ok = (difficulty: Difficulty = 1, timeMs = 10_000, category: Category = 'numeric') => ({
  correct: true,
  difficulty,
  timeMs,
  category,
});
const ko = (difficulty: Difficulty = 1) => ({ ...ok(difficulty), correct: false });

const session = (
  answers: SessionInput['answers'],
  extra: Partial<SessionInput> = {},
): SessionInput => ({
  mode: 'daily',
  total: answers.length,
  answers,
  categoryTotals: answers.reduce<SessionInput['categoryTotals']>(
    (t, a) => ({ ...t, [a.category]: (t[a.category] ?? 0) + 1 }),
    {},
  ),
  ...extra,
});

describe('answer XP', () => {
  it('10 × difficulty per right answer, nothing for a wrong one', () => {
    expect(answerXp([ok(1)])).toBe(10);
    expect(answerXp([ok(3)])).toBe(30);
    expect(answerXp([ko(3)])).toBe(0);
  });

  it('+5 when answered in less than 8 s', () => {
    expect(answerXp([ok(2, 7_999)])).toBe(25);
    expect(answerXp([ok(2, 8_000)])).toBe(20);
  });

  it('multiplier ×1.5 from 3 in a row, ×2 from 5, ×3 from 10', () => {
    // answers 1-2: ×1, 3-4: ×1.5, 5-9: ×2, 10: ×3
    expect(answerXp(Array(2).fill(ok()))).toBe(20);
    expect(answerXp(Array(3).fill(ok()))).toBe(20 + 15);
    expect(answerXp(Array(5).fill(ok()))).toBe(20 + 30 + 20);
    expect(answerXp(Array(10).fill(ok()))).toBe(20 + 30 + 100 + 30);
  });

  it('a mistake resets the multiplier', () => {
    expect(answerXp([ok(), ok(), ok(), ko(), ok()])).toBe(10 + 10 + 15 + 0 + 10);
  });

  it('rounds half points', () => {
    expect(answerXp([ok(1, 1), ok(1, 1), ok(1, 1)])).toBe(15 + 15 + 23); // 15 × 1.5 = 22.5
  });
});

describe('levels', () => {
  it('threshold = 50 × n × (n − 1)', () => {
    expect(levelFor(0)).toMatchObject({
      level: 1,
      levelStartXp: 0,
      nextLevelXp: 100,
      title: 'Débutant',
    });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toMatchObject({ level: 2, levelStartXp: 100, nextLevelXp: 300 });
    expect(levelFor(4499).level).toBe(9);
  });

  it('caps at level 10, "Esprit brillant"', () => {
    expect(levelFor(4500)).toMatchObject({
      level: 10,
      nextLevelXp: null,
      title: 'Esprit brillant',
    });
    expect(levelFor(1e6).level).toBe(10);
  });

  it('has 10 distinct titles', () => {
    const titles = new Set(Array.from({ length: 10 }, (_, n) => levelFor(50 * (n + 1) * n).title));
    expect(titles.size).toBe(10);
  });
});

describe('applySession', () => {
  const play = (state: EngagementState, day: string, input = session([ok()])) =>
    applySession(state, input, day);

  it('first session: XP, streak 1, level, "Premier pas"', () => {
    const { state, reward } = play(INITIAL_STATE, '2026-12-01');
    expect(reward.xp.total).toBe(10 + 50); // one right answer + perfect bonus
    expect(reward.streak).toEqual({ days: 1, extended: true, dayCovered: false });
    expect(reward.level).toMatchObject({ level: 1, xp: 60, leveledUp: false });
    expect(reward.newMedals.map((m) => m.id)).toContain('first_step');
    expect(state.xp).toBe(60);
  });

  it('perfect bonus only when every question is right', () => {
    const { reward } = play(INITIAL_STATE, '2026-12-01', session([ok(), ko()]));
    expect(reward.xp.bonuses.perfect).toBe(0);
    const unanswered = play(INITIAL_STATE, '2026-12-01', session([ok()], { total: 2 }));
    expect(unanswered.reward.xp.bonuses.perfect).toBe(0);
  });

  it('reports a level up', () => {
    const { reward } = play({ ...INITIAL_STATE, xp: 95 }, '2026-12-01');
    expect(reward.level).toMatchObject({ level: 2, leveledUp: true });
  });

  describe('streak', () => {
    const after = (
      lastActiveDay: string,
      streak: number,
      day: string,
      freezeWeek: string | null = null,
    ) => play({ ...INITIAL_STATE, lastActiveDay, streak, freezeWeek }, day).reward.streak;

    it('same day: unchanged', () => {
      expect(after('2026-12-01', 4, '2026-12-01')).toEqual({
        days: 4,
        extended: false,
        dayCovered: false,
      });
    });

    it('next day: +1', () => {
      expect(after('2026-12-01', 4, '2026-12-02')).toEqual({
        days: 5,
        extended: true,
        dayCovered: false,
      });
    });

    it('one missed day is covered once per week', () => {
      expect(after('2026-12-01', 4, '2026-12-03')).toEqual({
        days: 5,
        extended: true,
        dayCovered: true,
      });
    });

    it('a second missed day in the same week is not covered', () => {
      // 2026-12-02 is in ISO week 2026-W49, already used
      expect(after('2026-12-03', 4, '2026-12-05', '2026-W49')).toEqual({
        days: 1,
        extended: true,
        dayCovered: false,
      });
    });

    it('the cover comes back the next week', () => {
      expect(after('2026-12-07', 4, '2026-12-09', '2026-W49').dayCovered).toBe(true);
    });

    it('two missed days: back to 1, without losing XP or medals', () => {
      const before = {
        ...INITIAL_STATE,
        lastActiveDay: '2026-12-01',
        streak: 9,
        xp: 500,
        medals: ['streak_7' as const],
      };
      const { state } = play(before, '2026-12-04');
      expect(state.streak).toBe(1);
      expect(state.xp).toBeGreaterThan(500);
      expect(state.medals).toContain('streak_7');
    });
  });

  describe('daily goal', () => {
    const correct = (n: number) => session(Array.from({ length: n }, () => ok()));

    it('+50 XP once when the 20th right answer of the day lands', () => {
      const first = play(INITIAL_STATE, '2026-12-01', correct(15));
      expect(first.reward.dailyGoal).toEqual({
        correct: 15,
        target: 20,
        reached: false,
        justReached: false,
      });

      const second = play(first.state, '2026-12-01', correct(10));
      expect(second.reward.dailyGoal).toEqual({
        correct: 25,
        target: 20,
        reached: true,
        justReached: true,
      });
      expect(second.reward.xp.bonuses.dailyGoal).toBe(50);

      const third = play(second.state, '2026-12-01', correct(10));
      expect(third.reward.dailyGoal.justReached).toBe(false);
      expect(third.reward.xp.bonuses.dailyGoal).toBe(0);
    });

    it('resets the next day', () => {
      const { state } = play(INITIAL_STATE, '2026-12-01', correct(25));
      expect(play(state, '2026-12-02', correct(1)).reward.dailyGoal.correct).toBe(1);
    });
  });

  describe('sprint record', () => {
    const sprint = (n: number) =>
      session(
        Array.from({ length: n }, () => ok()),
        { mode: 'sprint', total: 30 },
      );

    it('+30 XP when the record is beaten', () => {
      const first = play(INITIAL_STATE, '2026-12-01', sprint(8));
      expect(first.reward.sprintRecord).toEqual({ best: 8, isNew: true });
      expect(first.reward.xp.bonuses.record).toBe(30);

      const lower = play(first.state, '2026-12-01', sprint(5));
      expect(lower.reward.sprintRecord).toEqual({ best: 8, isNew: false });
      expect(lower.reward.xp.bonuses.record).toBe(0);
    });

    it('no record for other modes', () => {
      expect(play(INITIAL_STATE, '2026-12-01').reward.sprintRecord).toBeNull();
    });
  });

  describe('medals (final list)', () => {
    const ids = (r: { reward: { newMedals: { id: string }[] } }) =>
      r.reward.newMedals.map((m) => m.id);
    const right = (n: number, difficulty: Difficulty = 1, category: Category = 'numeric') =>
      Array.from({ length: n }, () => ok(difficulty, 10_000, category));
    const fullTest = (perCategory: Record<Category, number>) =>
      session(
        (Object.entries(perCategory) as [Category, number][]).flatMap(([c, n]) => [
          ...right(n, 1, c),
          ...Array.from({ length: 5 - n }, () => ({ ...ko(), category: c })),
        ]),
        {
          mode: 'full_test',
          total: 20,
          categoryTotals: { sequence: 5, verbal: 5, numeric: 5, deduction: 5 },
        },
      );

    it('has the 14 final medals with their French titles', () => {
      expect(MEDALS.map((m) => [m.id, m.title])).toEqual([
        ['first_step', 'Premier pas'],
        ['combo_5', 'En rythme'],
        ['combo_10', 'Inarrêtable'],
        ['perfect', 'Sans faute'],
        ['sprint_15', 'Éclair'],
        ['sprint_25', 'Foudre'],
        ['daily_goal', 'Objectif tenu'],
        ['streak_3', 'Régulier'],
        ['streak_7', 'Une semaine'],
        ['correct_100', 'Centurion'],
        ['correct_500', 'Marathonien'],
        ['hard_10', 'Haut niveau'],
        ['all_round', 'Polyvalent'],
        ['level_5', 'Niveau 5'],
      ]);
    });

    it('are announced once', () => {
      const first = play(INITIAL_STATE, '2026-12-01');
      expect(ids(first)).toContain('first_step');
      expect(ids(play(first.state, '2026-12-01'))).not.toContain('first_step');
    });

    it('combo_5 / combo_10: right answers in a row within a session', () => {
      expect(ids(play(INITIAL_STATE, '2026-12-01', session(right(4))))).not.toContain('combo_5');
      expect(
        ids(play(INITIAL_STATE, '2026-12-01', session([...right(3), ko(), ...right(5)]))),
      ).toContain('combo_5');
      const ten = ids(play(INITIAL_STATE, '2026-12-01', session(right(10))));
      expect(ten).toEqual(expect.arrayContaining(['combo_5', 'combo_10']));
    });

    it('perfect: 100 % on a full test or a training of 10+ questions only', () => {
      const training = (n: number) => session(right(n), { mode: 'training' });
      expect(ids(play(INITIAL_STATE, '2026-12-01', training(10)))).toContain('perfect');
      expect(ids(play(INITIAL_STATE, '2026-12-01', training(9)))).not.toContain('perfect');
      expect(ids(play(INITIAL_STATE, '2026-12-01', session(right(10))))).not.toContain('perfect'); // daily
      const missing = session(right(9), { mode: 'training', total: 10 });
      expect(ids(play(INITIAL_STATE, '2026-12-01', missing))).not.toContain('perfect');
    });

    it('sprint_15 / sprint_25: right answers in one sprint', () => {
      const sprint = (n: number) => session(right(n), { mode: 'sprint' });
      expect(ids(play(INITIAL_STATE, '2026-12-01', sprint(14)))).not.toContain('sprint_15');
      expect(ids(play(INITIAL_STATE, '2026-12-01', sprint(15)))).toContain('sprint_15');
      expect(ids(play(INITIAL_STATE, '2026-12-01', sprint(25)))).toContain('sprint_25');
    });

    it('daily_goal when the goal is reached', () => {
      expect(ids(play(INITIAL_STATE, '2026-12-01', session(right(20))))).toContain('daily_goal');
    });

    it('streak_3 / streak_7', () => {
      const at = (streak: number) =>
        ids(play({ ...INITIAL_STATE, lastActiveDay: '2026-12-01', streak }, '2026-12-02'));
      expect(at(2)).toContain('streak_3');
      expect(at(6)).toContain('streak_7');
    });

    it('correct_100 / correct_500: total right answers', () => {
      expect(ids(play({ ...INITIAL_STATE, totalCorrect: 99 }, '2026-12-01'))).toContain(
        'correct_100',
      );
      expect(ids(play({ ...INITIAL_STATE, totalCorrect: 499 }, '2026-12-01'))).toContain(
        'correct_500',
      );
    });

    it('hard_10: 10 right answers at difficulty 3, over time', () => {
      const first = play(INITIAL_STATE, '2026-12-01', session(right(6, 3)));
      expect(ids(first)).not.toContain('hard_10');
      expect(ids(play(first.state, '2026-12-01', session(right(4, 3))))).toContain('hard_10');
      expect(ids(play(first.state, '2026-12-01', session(right(4, 2))))).not.toContain('hard_10');
    });

    it('all_round: 80 % in every category on a full test', () => {
      expect(
        ids(
          play(
            INITIAL_STATE,
            '2026-12-01',
            fullTest({ sequence: 4, verbal: 4, numeric: 5, deduction: 4 }),
          ),
        ),
      ).toContain('all_round');
      expect(
        ids(
          play(
            INITIAL_STATE,
            '2026-12-01',
            fullTest({ sequence: 5, verbal: 3, numeric: 5, deduction: 5 }),
          ),
        ),
      ).not.toContain('all_round');
    });

    it('level_5 when level 5 is reached', () => {
      expect(ids(play({ ...INITIAL_STATE, xp: 999 }, '2026-12-01'))).toContain('level_5');
    });
  });
});

describe('level titles (final)', () => {
  it('Débutant … Esprit brillant', () => {
    expect(Array.from({ length: 10 }, (_, n) => levelFor(50 * (n + 1) * n).title)).toEqual([
      'Débutant',
      'Curieux',
      'Apprenti',
      'Candidat',
      'Candidat solide',
      'Analyste',
      'Stratège',
      'Expert',
      'Maître du raisonnement',
      'Esprit brillant',
    ]);
  });
});

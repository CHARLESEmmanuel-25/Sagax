import { describe, expect, it } from 'vitest';
import type { Category, Difficulty, MedalId } from '@sagax/shared';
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
    const wrong = () => ko();
    /** A full test: 5 questions per category, n right in each. */
    const fullTest = (rightPerCategory: [number, number, number, number]) =>
      session(
        (['sequence', 'verbal', 'numeric', 'deduction'] as const).flatMap((c, i) => [
          ...right(rightPerCategory[i]!, 1, c),
          ...Array.from({ length: 5 - rightPerCategory[i]! }, () => ({ ...ko(), category: c })),
        ]),
        { mode: 'full_test', total: 20 },
      );
    const D = '2026-12-01';
    const next = '2026-12-02';
    /** One session of a single right answer at level 1, not fast: 10 XP + 50 perfect bonus. */
    const one = session(right(1));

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

    // [medal, session that unlocks it, session just below the threshold]
    type Case = [MedalId, () => string[], () => string[]];
    const cases: Case[] = [
      [
        'first_step',
        () => ids(play(INITIAL_STATE, D, one)),
        // Below = no session completed yet.
        () =>
          MEDALS.filter((m) => m.earned(INITIAL_STATE, { ...one, correct: 0, bestCombo: 0 })).map(
            (m) => m.id,
          ),
      ],
      [
        'combo_5',
        () => ids(play(INITIAL_STATE, D, session([...right(3), wrong(), ...right(5)]))),
        () => ids(play(INITIAL_STATE, D, session([...right(4), wrong(), ...right(4)]))),
      ],
      [
        'combo_10',
        () => ids(play(INITIAL_STATE, D, session(right(10)))),
        () => ids(play(INITIAL_STATE, D, session([...right(9), wrong(), ...right(9)]))),
      ],
      [
        'perfect',
        () => ids(play(INITIAL_STATE, D, session(right(10), { mode: 'training' }))),
        () => ids(play(INITIAL_STATE, D, session(right(9), { mode: 'training' }))),
      ],
      [
        'sprint_15',
        () => ids(play(INITIAL_STATE, D, session(right(15), { mode: 'sprint' }))),
        () => ids(play(INITIAL_STATE, D, session(right(14), { mode: 'sprint' }))),
      ],
      [
        'sprint_25',
        () => ids(play(INITIAL_STATE, D, session(right(25), { mode: 'sprint' }))),
        () => ids(play(INITIAL_STATE, D, session(right(24), { mode: 'sprint' }))),
      ],
      [
        'daily_goal',
        () => ids(play(INITIAL_STATE, D, session(right(20)))),
        () => ids(play(INITIAL_STATE, D, session(right(19)))),
      ],
      [
        'streak_3',
        () => ids(play({ ...INITIAL_STATE, lastActiveDay: D, streak: 2 }, next, one)),
        () => ids(play({ ...INITIAL_STATE, lastActiveDay: D, streak: 1 }, next, one)),
      ],
      [
        'streak_7',
        () => ids(play({ ...INITIAL_STATE, lastActiveDay: D, streak: 6 }, next, one)),
        () => ids(play({ ...INITIAL_STATE, lastActiveDay: D, streak: 5 }, next, one)),
      ],
      [
        'correct_100',
        () => ids(play({ ...INITIAL_STATE, totalCorrect: 99 }, D, one)),
        () => ids(play({ ...INITIAL_STATE, totalCorrect: 98 }, D, one)),
      ],
      [
        'correct_500',
        () => ids(play({ ...INITIAL_STATE, totalCorrect: 499 }, D, one)),
        () => ids(play({ ...INITIAL_STATE, totalCorrect: 498 }, D, one)),
      ],
      [
        'hard_10',
        () => ids(play({ ...INITIAL_STATE, hardCorrect: 9 }, D, session(right(1, 3)))),
        () => ids(play({ ...INITIAL_STATE, hardCorrect: 8 }, D, session(right(1, 3)))),
      ],
      [
        'all_round',
        () => ids(play(INITIAL_STATE, D, fullTest([4, 4, 4, 4]))),
        () => ids(play(INITIAL_STATE, D, fullTest([5, 5, 5, 3]))),
      ],
      [
        'level_5',
        // Level 5 starts at 50 × 5 × 4 = 1000 XP; the session brings 60.
        () => ids(play({ ...INITIAL_STATE, xp: 940 }, D, one)),
        () => ids(play({ ...INITIAL_STATE, xp: 939 }, D, one)),
      ],
    ];

    it('one case per medal', () => {
      expect(cases.map(([id]) => id)).toEqual(MEDALS.map((m) => m.id));
    });

    it.each(cases)('%s: unlocked at the threshold, not just below', (id, unlock, below) => {
      expect(unlock()).toContain(id);
      expect(below()).not.toContain(id);
    });

    it('are announced once', () => {
      const first = play(INITIAL_STATE, D, one);
      expect(ids(first)).toContain('first_step');
      expect(ids(play(first.state, D, one))).not.toContain('first_step');
    });

    it('hard_10 counts across sessions, only at difficulty 3', () => {
      const first = play(INITIAL_STATE, D, session(right(6, 3)));
      expect(first.state.hardCorrect).toBe(6);
      expect(ids(play(first.state, D, session(right(4, 3))))).toContain('hard_10');
      expect(ids(play(first.state, D, session(right(4, 2))))).not.toContain('hard_10');
    });

    it('perfect: not on a daily session, not with an unanswered question', () => {
      expect(ids(play(INITIAL_STATE, D, session(right(10))))).not.toContain('perfect');
      expect(
        ids(play(INITIAL_STATE, D, session(right(9), { mode: 'training', total: 10 }))),
      ).not.toContain('perfect');
    });

    it('all_round: only on a full test', () => {
      expect(
        ids(play(INITIAL_STATE, D, { ...fullTest([5, 5, 5, 5]), mode: 'training' })),
      ).not.toContain('all_round');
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

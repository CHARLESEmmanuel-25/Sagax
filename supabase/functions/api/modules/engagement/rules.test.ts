import { describe, expect, it } from 'vitest';
import type { Category, Difficulty } from '@sagax/shared';
import {
  answerXp,
  applySession,
  INITIAL_STATE,
  isoWeek,
  levelFor,
  localDay,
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

  describe('medals', () => {
    it('are announced once', () => {
      const first = play(INITIAL_STATE, '2026-12-01');
      const second = play(first.state, '2026-12-01');
      expect(second.reward.newMedals.map((m) => m.id)).not.toContain('first_step');
    });

    it('all_categories once every category has a right answer', () => {
      const all = session([
        ok(1, 1, 'sequence'),
        ok(1, 1, 'verbal'),
        ok(1, 1, 'numeric'),
        ok(1, 1, 'deduction'),
      ]);
      expect(play(INITIAL_STATE, '2026-12-01', all).reward.newMedals.map((m) => m.id)).toContain(
        'all_categories',
      );
    });

    it('full_test after a full test', () => {
      const r = play(
        INITIAL_STATE,
        '2026-12-01',
        session([ok()], { mode: 'full_test', total: 20 }),
      );
      expect(r.reward.newMedals.map((m) => m.id)).toContain('full_test');
    });

    it('streak_7 on the 7th day', () => {
      const r = play({ ...INITIAL_STATE, lastActiveDay: '2026-12-01', streak: 6 }, '2026-12-02');
      expect(r.reward.newMedals.map((m) => m.id)).toContain('streak_7');
    });
  });
});

describe('localDay', () => {
  it('uses the player time zone', () => {
    expect(localDay('2026-12-01T23:30:00Z', 'Europe/Paris')).toBe('2026-12-02');
    expect(localDay('2026-12-01T23:30:00Z', 'America/New_York')).toBe('2026-12-01');
  });

  it('falls back to Europe/Paris on an unknown zone', () => {
    expect(localDay('2026-12-01T23:30:00Z', 'Mars/Olympus')).toBe('2026-12-02');
  });
});

describe('isoWeek', () => {
  it.each([
    ['2026-12-04', '2026-W49'],
    ['2026-11-30', '2026-W49'],
    ['2026-12-06', '2026-W49'],
    ['2026-12-07', '2026-W50'],
    ['2026-01-01', '2026-W01'],
    ['2027-01-01', '2026-W53'],
    ['2024-12-30', '2025-W01'],
  ])('%s → %s', (day, week) => expect(isoWeek(day)).toBe(week));
});

import { describe, expect, it } from 'vitest';
import type { Category, Difficulty } from '@sagax/shared';
import type { AppEvent } from '../../core/events.ts';
import {
  addSession,
  buildPlan,
  categoryStats,
  history,
  readinessScore,
  weakestCategory,
  type DayRecord,
} from './rules.ts';

type Completed = Extract<AppEvent, { type: 'session.completed' }>;

const event = (mode: Completed['mode'], answers: [Category, Difficulty, boolean][]): Completed => ({
  type: 'session.completed',
  userId: 'u1',
  sessionId: 's',
  mode,
  completedAt: '2026-12-01T09:00:00Z',
  timezone: 'UTC',
  total: answers.length,
  categoryTotals: {},
  answers: answers.map(([category, difficulty, correct]) => ({
    category,
    difficulty,
    correct,
    timeMs: 5000,
  })),
});

/** n answers of a category at a level, k of them right, on a day. */
const day = (d: string, ...parts: [Category, number, number, Difficulty][]): DayRecord =>
  parts.reduce<DayRecord | null>(
    (rec, [cat, n, k, lvl]) =>
      addSession(
        rec,
        event(
          'daily',
          Array.from({ length: n }, (_, i) => [cat, lvl, i < k]),
        ),
        d,
      ),
    null,
  )!;

describe('addSession', () => {
  it('aggregates a day', () => {
    let rec = addSession(
      null,
      event('daily', [
        ['verbal', 2, true],
        ['numeric', 1, false],
      ]),
      '2026-12-01',
    );
    rec = addSession(rec, event('training', [['deduction', 3, true]]), '2026-12-01');
    expect(rec).toEqual({
      day: '2026-12-01',
      sessions: 2,
      answered: 3,
      correct: 2,
      categories: {
        verbal: { answered: 1, correct: 1, difficultySum: 2 },
        numeric: { answered: 1, correct: 0, difficultySum: 1 },
        deduction: { answered: 1, correct: 1, difficultySum: 3 },
      },
      modes: { daily: 1, training: ['deduction'] },
    });
  });
});

describe('readinessScore', () => {
  const today = '2026-12-14';

  it('0 when nothing was played', () => {
    expect(readinessScore([], today)).toBe(0);
  });

  it('100 for 10+ right answers at level 3 in every category', () => {
    const d = day(
      '2026-12-10',
      ['sequence', 10, 10, 3],
      ['verbal', 10, 10, 3],
      ['numeric', 10, 10, 3],
      ['deduction', 10, 10, 3],
    );
    expect(readinessScore([d], today)).toBe(100);
  });

  it('level coefficient: 0.6 at level 1, 0.8 at level 2', () => {
    const all = (lvl: Difficulty) =>
      day(
        '2026-12-10',
        ['sequence', 10, 10, lvl],
        ['verbal', 10, 10, lvl],
        ['numeric', 10, 10, lvl],
        ['deduction', 10, 10, lvl],
      );
    expect(readinessScore([all(1)], today)).toBe(60);
    expect(readinessScore([all(2)], today)).toBe(80);
  });

  it('less than 10 answers counts pro rata (n/10)', () => {
    // one category, 5 answers all right at level 3: 1 × 1 × 0.5 = 0.5 → /4 categories = 12.5 → 13
    expect(readinessScore([day('2026-12-10', ['verbal', 5, 5, 3])], today)).toBe(13);
  });

  it('rate × coefficient, mean level per category', () => {
    // numeric: 20 answers, 15 right, half at level 1 and half at level 3 → mean 2 → 0.75 × 0.8 = 0.6 → 15
    const d1 = day('2026-12-10', ['numeric', 10, 10, 1]);
    const d2 = day('2026-12-11', ['numeric', 10, 5, 3]);
    expect(readinessScore([d1, d2], today)).toBe(15);
  });

  it('only the last 14 days count (today included)', () => {
    const old = day('2026-11-30', ['verbal', 10, 10, 3]);
    const edge = day('2026-12-01', ['numeric', 10, 10, 3]);
    expect(readinessScore([old, edge], today)).toBe(25);
  });
});

describe('categoryStats (F27)', () => {
  it('rate over 14 days and a 7-day trend', () => {
    const today = '2026-12-07';
    const stats = categoryStats(
      [day('2026-12-06', ['verbal', 4, 3, 1]), day('2026-12-07', ['verbal', 4, 1, 1])],
      today,
    );
    const verbal = stats.find((s) => s.category === 'verbal')!;
    expect(verbal).toMatchObject({ answered: 8, correct: 4, rate: 50 });
    expect(verbal.trend).toHaveLength(7);
    expect(verbal.trend.at(-1)).toEqual({ day: '2026-12-07', rate: 25 });
    expect(verbal.trend.at(-2)).toEqual({ day: '2026-12-06', rate: 75 });
    expect(verbal.trend[0]).toEqual({ day: '2026-12-01', rate: null });
    expect(stats.find((s) => s.category === 'numeric')).toMatchObject({ answered: 0, rate: null });
  });
});

describe('history (F26)', () => {
  it('30 days, oldest first, empty days included', () => {
    const h = history([day('2026-12-01', ['verbal', 3, 2, 1])], '2026-12-01');
    expect(h).toHaveLength(30);
    expect(h[0]).toEqual({ day: '2026-11-02', sessions: 0, answered: 0, correct: 0 });
    expect(h.at(-1)).toEqual({ day: '2026-12-01', sessions: 1, answered: 3, correct: 2 });
  });
});

describe('weakestCategory', () => {
  it('never played first, then the lowest weighted rate', () => {
    const played = day(
      '2026-12-01',
      ['sequence', 10, 9, 2],
      ['verbal', 10, 2, 2],
      ['numeric', 10, 5, 2],
    );
    expect(weakestCategory([played], '2026-12-01')).toBe('deduction');
    const all = day(
      '2026-12-01',
      ['sequence', 10, 9, 2],
      ['verbal', 10, 2, 2],
      ['numeric', 10, 5, 2],
      ['deduction', 10, 8, 2],
    );
    expect(weakestCategory([all], '2026-12-01')).toBe('verbal');
  });
});

describe('buildPlan (F29)', () => {
  it('from today to the day before the test, 3 tasks a day', () => {
    const plan = buildPlan('2026-12-01', '2026-12-05', null, 'verbal');
    expect(plan.map((d) => d.day)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(plan[0]?.tasks).toEqual([
      { kind: 'daily', done: false },
      { kind: 'sprint', done: false },
      { kind: 'training', category: 'verbal', done: false },
    ]);
  });

  it('a full test replaces the sprint every 7 days before the test (J-7, J-14…)', () => {
    const plan = buildPlan('2026-12-01', '2026-12-16', null, 'verbal');
    const withFullTest = plan
      .filter((d) => d.tasks.some((t) => t.kind === 'full_test'))
      .map((d) => d.day);
    expect(withFullTest).toEqual(['2026-12-02', '2026-12-09']);
    expect(plan.every((d) => d.tasks.length === 3)).toBe(true);
  });

  it("ticks today's tasks already done", () => {
    const today = addSession(
      addSession(null, event('daily', [['numeric', 1, true]]), '2026-12-01'),
      event('training', [['verbal', 1, true]]),
      '2026-12-01',
    );
    const [first] = buildPlan('2026-12-01', '2026-12-05', today, 'verbal');
    expect(first?.tasks.map((t) => t.done)).toEqual([true, false, true]);
  });

  it('training on another category does not tick the task', () => {
    const today = addSession(null, event('training', [['numeric', 1, true]]), '2026-12-01');
    expect(buildPlan('2026-12-01', '2026-12-05', today, 'verbal')[0]?.tasks[2]?.done).toBe(false);
  });

  it('empty without a future test date', () => {
    expect(buildPlan('2026-12-01', null, null, 'verbal')).toEqual([]);
    expect(buildPlan('2026-12-01', '2026-12-01', null, 'verbal')).toEqual([]);
  });
});

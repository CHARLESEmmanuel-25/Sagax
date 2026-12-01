import type { CategoryStatsView, EngagementView, Readiness } from '@sagax/shared';
import { describe, expect, it } from 'vitest';
import { buildProgress } from './view.ts';

const engagement = {
  xp: 640,
  level: { level: 4, title: 'Analyste', levelStartXp: 600, nextLevelXp: 1000 },
  streak: { days: 13, activeToday: true },
  dailyGoal: { correct: 0, target: 20, reached: false },
  sprintRecord: 18,
  totalCorrect: 412,
  medals: [
    { id: 'first_step', title: 'Premier pas', earned: true },
    { id: 'perfect', title: 'Sans faute', earned: false },
    { id: 'combo_5', title: 'En rythme', earned: true },
  ],
  sax: { headScale: 1.15, asleep: false },
} as unknown as EngagementView;
const readiness: Readiness = {
  testType: 'company',
  testDate: '2026-12-13',
  daysLeft: 12,
  score: 64,
};
const stat = (category: string, rate: number | null) =>
  ({
    category,
    answered: rate === null ? 0 : 10,
    correct: 0,
    rate,
    trend: [],
  }) as unknown as CategoryStatsView[number];

describe('buildProgress (maquette 14)', () => {
  it('numbers, readiness and medals (earned first, count)', () => {
    const v = buildProgress(engagement, readiness, null);
    expect(v.level).toBe(4);
    expect(v.readiness).toBe(64);
    expect(v.numbers).toEqual([
      { value: '412', label: 'bonnes réponses' },
      { value: '13', label: 'jours de série' },
      { value: '18', label: 'record sprint' },
    ]);
    expect(v.medals.map((m) => m.title)).toEqual(['Premier pas', 'En rythme', 'Sans faute']);
    expect(v.medalCount).toBe('2/3');
  });

  it('no test date → no readiness', () => {
    const none: Readiness = { testType: null, testDate: null, daysLeft: null, score: null };
    expect(buildProgress(engagement, none, null).readiness).toBeNull();
  });

  it('categories: locked without Premium, best rate first and never played last with it', () => {
    expect(buildProgress(engagement, readiness, null).categories).toBeNull();
    const v = buildProgress(engagement, readiness, [
      stat('numeric', 48),
      stat('verbal', null),
      stat('sequence', 82),
      stat('deduction', 71),
    ]);
    expect(v.categories).toEqual([
      { label: 'Suites logiques', rate: 82 },
      { label: 'Logique & déduction', rate: 71 },
      { label: 'Calcul & numérique', rate: 48 },
      { label: 'Raisonnement verbal', rate: null },
    ]);
  });
});

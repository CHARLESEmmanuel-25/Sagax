import { describe, expect, it } from 'vitest';
import type { EngagementView, Entitlements, Focus, Readiness } from '@sagax/shared';
import { buildHome } from './home.ts';

const engagement = {
  xp: 640,
  level: { level: 4, title: 'Candidat', levelStartXp: 600, nextLevelXp: 1000 },
  streak: { days: 12, activeToday: false },
  dailyGoal: { correct: 14, target: 20, reached: false },
  sprintRecord: 18,
  totalCorrect: 412,
  medals: [],
  sax: { headScale: 1.15, asleep: false },
} as EngagementView;
const noDate: Readiness = { testType: null, testDate: null, daysLeft: null, score: null };
const focus: Focus = {
  categories: [
    { category: 'numeric', rate: 48 },
    { category: 'verbal', rate: 60 },
  ],
};
const free: Entitlements = { premium: false, trial: false, premiumUntil: null, fullTestsLeft: 1 };

describe('buildHome (accueil)', () => {
  it('streak, level, daily goal, sprint record', () => {
    expect(buildHome(engagement, noDate, focus, free)).toMatchObject({
      streak: 12,
      level: 4,
      goal: { correct: 14, target: 20, reached: false, label: '14/20' },
      sprintRecord: 'RECORD 18',
    });
  });

  it('daily session priority: first focus category with its rate', () => {
    expect(buildHome(engagement, noDate, focus, free).priority).toBe(
      'Priorité : Calcul & numérique (48 %)',
    );
    const neverPlayed: Focus = { categories: [{ category: 'deduction', rate: null }] };
    expect(buildHome(engagement, noDate, neverPlayed, free).priority).toBe(
      'Priorité : Logique & déduction',
    );
  });

  it('test card only with a date: label by test type, J-X, readiness out of 100', () => {
    expect(buildHome(engagement, noDate, focus, free).testCard).toBeNull();
    const withDate: Readiness = {
      testType: 'company',
      testDate: '2026-12-12',
      daysLeft: 12,
      score: 64,
    };
    expect(buildHome(engagement, withDate, focus, free).testCard).toEqual({
      label: 'TON TEST EN ENTREPRISE',
      countdown: 'J-12',
      readiness: 64,
    });
    expect(
      buildHome(engagement, { ...withDate, testType: 'public_exam', daysLeft: 0 }, focus, free)
        .testCard,
    ).toMatchObject({
      label: 'TON CONCOURS',
      countdown: 'Jour J',
    });
    expect(
      buildHome(engagement, { ...withDate, testType: null }, focus, free).testCard?.label,
    ).toBe('TON TEST');
  });

  it('full test tile: free quota left, or unlimited with Premium', () => {
    expect(buildHome(engagement, noDate, focus, free).fullTest).toEqual({
      label: '1 GRATUIT/SEM.',
      available: true,
    });
    expect(buildHome(engagement, noDate, focus, { ...free, fullTestsLeft: 0 }).fullTest).toEqual({
      label: '0 GRATUIT/SEM.',
      available: false,
    });
    expect(
      buildHome(engagement, noDate, focus, {
        premium: true,
        trial: false,
        premiumUntil: '2099-01-01',
        fullTestsLeft: null,
      }).fullTest,
    ).toEqual({ label: 'ILLIMITÉ', available: true });
  });

  it('« Plus que X questions » until the daily goal is reached', () => {
    expect(buildHome(engagement, noDate, focus, free).goal.message).toBe('Plus que 6 questions');
    const almost = { ...engagement, dailyGoal: { correct: 19, target: 20, reached: false } };
    expect(buildHome(almost, noDate, focus, free).goal.message).toBe('Plus qu’une question');
  });

  it('level card: title and progress within the level (no next level = full bar)', () => {
    expect(buildHome(engagement, noDate, focus, free).levelCard).toEqual({
      title: 'Candidat',
      xpLabel: '640/1000 XP',
      progress: 0.1,
    });
    const top = { ...engagement, level: { ...engagement.level, nextLevelXp: null } };
    expect(buildHome(top, noDate, focus, free).levelCard).toEqual({
      title: 'Candidat',
      xpLabel: '640 XP',
      progress: 1,
    });
  });

  it('« À demain ! » once the daily goal is reached', () => {
    const done = { ...engagement, dailyGoal: { correct: 21, target: 20, reached: true } };
    expect(buildHome(done, noDate, focus, free).goal).toMatchObject({
      reached: true,
      label: '20/20',
      message: 'À demain !',
    });
  });
});

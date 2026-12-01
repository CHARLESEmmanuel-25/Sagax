import { describe, expect, it } from 'vitest';
import type { EngagementView } from '@sagax/shared';
import { createEventBus } from '../../core/events.ts';
import { createMemoryTracer } from '../tracer/index.ts';
import { createProgress } from './service.ts';
import { createMemoryProgressStore } from './testing.ts';

const now = new Date('2026-12-01T09:00:00Z');
const tz = 'Europe/Paris';
const member = { id: 'u1', isAnonymous: false };
const anonymous = { id: 'u1', isAnonymous: true };

const engagementView = {
  xp: 230,
  level: { level: 2, title: 'Curieux', levelStartXp: 100, nextLevelXp: 300 },
  streak: { days: 3, activeToday: true },
  dailyGoal: { correct: 10, target: 20, reached: false },
  sprintRecord: 12,
  totalCorrect: 42,
  medals: [
    { id: 'first_step', title: 'Premier pas', earned: true },
    { id: 'streak_3', title: '3 jours de suite', earned: false },
  ],
  sax: { headScale: 1.05, asleep: false },
} as EngagementView;

function setup(premium = false) {
  const store = createMemoryProgressStore();
  const progress = createProgress({
    store,
    getEngagement: async () => engagementView,
    isPremium: async () => premium,
  });
  const bus = createEventBus();
  progress.subscribe(bus, createMemoryTracer().tracer);
  const play = (mode: 'daily' | 'training', correct: boolean[]) =>
    bus.publish({
      type: 'session.completed',
      userId: 'u1',
      sessionId: 's',
      mode,
      completedAt: now.toISOString(),
      timezone: tz,
      total: correct.length,
      answers: correct.map((c) => ({
        category: 'verbal',
        difficulty: 3,
        correct: c,
        timeMs: 5000,
      })),
    });
  return { progress, play };
}

describe('test date (F03)', () => {
  it('future only, removable', async () => {
    const { progress } = setup();
    await expect(progress.setTestDate('u1', '2026-12-01', now, tz)).rejects.toMatchObject({
      code: 'back.progress.test_date_past',
    });
    expect(await progress.setTestDate('u1', '2026-12-20', now, tz)).toEqual({
      testDate: '2026-12-20',
    });
    expect(await progress.setTestDate('u1', null, now, tz)).toEqual({ testDate: null });
  });
});

describe('readiness (F28), open to everyone', () => {
  it('hidden without a date', async () => {
    expect(await setup().progress.readiness('u1', now, tz)).toEqual({
      testType: null,
      testDate: null,
      daysLeft: null,
      score: null,
    });
  });

  it('J-X and score from the sessions played', async () => {
    const { progress, play } = setup();
    await progress.setTestDate('u1', '2026-12-11', now, tz);
    await play('daily', Array(10).fill(true));
    expect(await progress.readiness('u1', now, tz)).toEqual({
      testType: null,
      testDate: '2026-12-11',
      daysLeft: 10,
      score: 25,
    });
  });
});

describe('progress (F26)', () => {
  it('account required', async () => {
    await expect(setup().progress.progress(anonymous, now, tz)).rejects.toMatchObject({
      code: 'back.identity.account_required',
    });
  });

  it('level, totals, earned medals and 30-day history', async () => {
    const { progress, play } = setup();
    await play('daily', [true, false]);
    const view = await progress.progress(member, now, tz);
    expect(view).toMatchObject({
      level: 2,
      xp: 230,
      totalCorrect: 42,
      streak: 3,
      sprintRecord: 12,
    });
    expect(view.medals).toEqual([{ id: 'first_step', title: 'Premier pas' }]);
    expect(view.history).toHaveLength(30);
    expect(view.history.at(-1)).toEqual({
      day: '2026-12-01',
      sessions: 1,
      answered: 2,
      correct: 1,
    });
  });
});

describe('stats (F27) and plan (F29): Premium', () => {
  it('account then Premium required', async () => {
    const { progress } = setup(false);
    await expect(progress.stats(anonymous, now, tz)).rejects.toMatchObject({
      code: 'back.identity.account_required',
    });
    await expect(progress.stats(member, now, tz)).rejects.toMatchObject({
      code: 'back.entitlements.premium_required',
    });
    await expect(progress.plan(member, now, tz)).rejects.toMatchObject({
      code: 'back.entitlements.premium_required',
    });
  });

  it('stats per category', async () => {
    const { progress, play } = setup(true);
    await play('daily', [true, true, false, false]);
    const verbal = (await progress.stats(member, now, tz)).find((s) => s.category === 'verbal');
    expect(verbal).toMatchObject({ answered: 4, correct: 2, rate: 50 });
  });

  it("plan ticks today's daily session", async () => {
    const { progress, play } = setup(true);
    await progress.setTestDate('u1', '2026-12-04', now, tz);
    await play('daily', [true]);
    const plan = await progress.plan(member, now, tz);
    expect(plan.days).toHaveLength(3);
    expect(plan.days[0]?.tasks[0]).toEqual({ kind: 'daily', done: true });
  });
});

describe('test type (onboarding 1/3, « TON TEST SHL »)', () => {
  it('stored with the date, shown even without a date', async () => {
    const { progress } = setup();
    expect((await progress.readiness('u1', now, tz)).testType).toBeNull();
    await progress.setTestDate('u1', null, now, tz, 'public_exam');
    expect(await progress.readiness('u1', now, tz)).toEqual({
      testType: 'public_exam',
      testDate: null,
      daysLeft: null,
      score: null,
    });
    await progress.setTestDate('u1', '2026-12-13', now, tz);
    expect(await progress.readiness('u1', now, tz)).toMatchObject({
      testType: 'public_exam',
      daysLeft: 12,
    });
  });
});

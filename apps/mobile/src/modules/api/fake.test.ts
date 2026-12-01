import { describe, expect, it } from 'vitest';
import type { CreateSessionResponse } from '@sagax/shared';
import { createFakeApi } from './fake.ts';

const allRight = (s: CreateSessionResponse) =>
  s.questions.map((q) => ({ questionId: q.id, choiceIndex: q.answerIndex, timeMs: 5000 }));

describe('fake api (develop and test the app without the back)', () => {
  it('sizes like the back: placement 6, daily 10, sprint 30, full test 20, training 10', async () => {
    const api = createFakeApi();
    for (const [mode, size] of [
      ['placement', 6],
      ['daily', 10],
      ['sprint', 30],
      ['full_test', 20],
    ] as const) {
      expect((await api.startSession({ mode })).questions).toHaveLength(size);
    }
    const training = await api.startSession({ mode: 'training', category: 'verbal' });
    expect(training.questions.every((q) => q.category === 'verbal')).toBe(true);
  });

  it('every question: 4 distinct choices, one answer, an explanation', async () => {
    const { questions } = await createFakeApi().startSession({ mode: 'sprint' });
    for (const q of questions) {
      expect(new Set(q.choices).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.explanation).toContain(q.choices[q.answerIndex]!);
    }
    expect(new Set(questions.map((q) => q.prompt)).size).toBe(questions.length);
  });

  it('grades the answers and updates the home screen numbers', async () => {
    const api = createFakeApi();
    const session = await api.startSession({ mode: 'daily' });
    const summary = await api.completeSession(session.sessionId, { answers: allRight(session) });
    expect(summary.score).toEqual({ correct: 10, total: 10, percent: 100 });
    expect(summary.reward.xp.total).toBeGreaterThan(0);
    const home = await api.getEngagement();
    expect(home.xp).toBe(summary.reward.xp.total);
    expect(home.dailyGoal.correct).toBe(10);
    expect(home.streak.days).toBe(1);
  });

  it('a session cannot be completed twice', async () => {
    const api = createFakeApi();
    const s = await api.startSession({ mode: 'daily' });
    await api.completeSession(s.sessionId, { answers: [] });
    await expect(api.completeSession(s.sessionId, { answers: [] })).rejects.toMatchObject({
      code: 'back.game.session_completed',
    });
  });

  it('explanations: account_required while anonymous, +2 XP once registered', async () => {
    const api = createFakeApi();
    const s = await api.startSession({ mode: 'daily' });
    const q = s.questions[0]!;
    await expect(api.readExplanation(s.sessionId, q.id)).rejects.toMatchObject({
      code: 'back.identity.account_required',
    });
    expect((await api.linkAccount()).isAnonymous).toBe(false);
    expect(await api.readExplanation(s.sessionId, q.id)).toEqual({ awarded: true, xp: 2 });
    expect(await api.readExplanation(s.sessionId, q.id)).toEqual({ awarded: false, xp: 0 });
  });

  it('one free full test per week', async () => {
    const api = createFakeApi();
    await api.startSession({ mode: 'full_test' });
    await expect(api.startSession({ mode: 'full_test' })).rejects.toMatchObject({
      code: 'back.entitlements.quota_exceeded',
    });
    expect((await api.getEntitlements()).fullTestsLeft).toBe(0);
  });

  it('can start registered, and test date drives readiness', async () => {
    const api = createFakeApi({ registered: true });
    expect((await api.getMe()).isAnonymous).toBe(false);
    expect(await api.getReadiness()).toEqual({
      testType: null,
      testDate: null,
      daysLeft: null,
      score: null,
    });
    await api.setTestDate({ date: null, testType: 'company' });
    expect((await api.getReadiness()).testType).toBe('company');
    await api.setTestDate({ date: '2099-01-01' });
    expect((await api.getReadiness()).testDate).toBe('2099-01-01');
    await expect(api.setTestDate({ date: '2000-01-01' })).rejects.toMatchObject({
      code: 'back.progress.test_date_past',
    });
  });
});

describe('fake focus', () => {
  it('never played categories first, then the lowest rate', async () => {
    const api = createFakeApi();
    expect((await api.getFocus()).categories.map((c) => c.category)).toEqual([
      'sequence',
      'verbal',
    ]);
    const s = await api.startSession({ mode: 'training', category: 'sequence' });
    await api.completeSession(s.sessionId, {
      answers: s.questions.map((q, i) => ({
        questionId: q.id,
        choiceIndex: i < 3 ? q.answerIndex : (q.answerIndex + 1) % 4,
        timeMs: 1,
      })),
    });
    expect((await api.getFocus()).categories).toEqual([
      { category: 'verbal', rate: null },
      { category: 'numeric', rate: null },
    ]);
  });
});

describe('fake stats (Premium)', () => {
  it('premium_required for a free player', async () => {
    await expect(createFakeApi().getStats()).rejects.toMatchObject({
      code: 'back.entitlements.premium_required',
    });
  });
  it('rate per category for a Premium player, null when never played', async () => {
    const api = createFakeApi({ premium: true });
    const s = await api.startSession({ mode: 'training', category: 'numeric' });
    await api.completeSession(s.sessionId, { answers: allRight(s) });
    const stats = await api.getStats();
    expect(stats.map((c) => c.category)).toEqual(['sequence', 'verbal', 'numeric', 'deduction']);
    expect(stats.find((c) => c.category === 'numeric')).toMatchObject({ rate: 100 });
    expect(stats.find((c) => c.category === 'verbal')).toMatchObject({ answered: 0, rate: null });
    expect((await api.getEntitlements()).premium).toBe(true);
  });
});

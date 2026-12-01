import { beforeEach, describe, expect, it } from 'vitest';
import type { AnswerInput, Question } from '@sagax/shared';
import { createEventBus, type AppEvent } from '../../core/events.ts';
import { seededRng } from '../questions/index.ts';
import { createMemoryTracer } from '../tracer/index.ts';
import { CodedError } from '../../core/errors.ts';
import { completeSession, getFocus, readExplanation, startSession } from './service.ts';
import { createMemoryGameStore } from './testing.ts';
import type { GameContext } from './types.ts';

let ctx: GameContext;
let events: AppEvent[];

beforeEach(() => {
  const bus = createEventBus();
  events = [];
  bus.subscribe('session.completed', (e) => void events.push(e));
  let n = 0;
  ctx = {
    store: createMemoryGameStore(),
    bus,
    tracer: createMemoryTracer().tracer,
    rng: seededRng(9),
    now: () => new Date('2026-12-01T09:00:00Z'),
    newId: () => `s${++n}`,
  };
});

const answer = (q: Question, right: boolean, timeMs = 5000): AnswerInput => ({
  questionId: q.id,
  choiceIndex: right ? q.answerIndex : (q.answerIndex + 1) % 4,
  timeMs,
});

describe('startSession', () => {
  it('returns a batch with answers and explanations, starting at level 1', async () => {
    const s = await startSession(ctx, 'u1', 'daily');
    expect(s).toMatchObject({ sessionId: 's1', mode: 'daily' });
    expect(s.questions).toHaveLength(10);
    expect(
      s.questions.every((q) => q.difficulty === 1 && q.explanation && q.answerIndex >= 0),
    ).toBe(true);
  });
});

describe('completeSession', () => {
  it('grades on the server, publishes session.completed and returns the score', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'daily');
    const answers = questions.map((q, i) => answer(q, i < 7));

    const result = await completeSession(ctx, 'u1', sessionId, answers, 'Europe/Paris');

    expect(result.score).toEqual({ correct: 7, total: 10, percent: 70 });
    expect(result.byCategory.reduce((n, c) => n + c.total, 0)).toBe(10);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'session.completed',
      userId: 'u1',
      sessionId,
      mode: 'daily',
      total: 10,
      timezone: 'Europe/Paris',
      completedAt: '2026-12-01T09:00:00.000Z',
    });
    expect(
      events[0]?.type === 'session.completed' && events[0].answers.filter((a) => a.correct),
    ).toHaveLength(7);
  });

  it('sprint: the score counts answered questions only', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'sprint');
    const result = await completeSession(
      ctx,
      'u1',
      sessionId,
      questions.slice(0, 12).map((q) => answer(q, true)),
      'UTC',
    );
    expect(result.score).toEqual({ correct: 12, total: 12, percent: 100 });
  });

  it('full test: unanswered questions count as wrong', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'full_test');
    const result = await completeSession(
      ctx,
      'u1',
      sessionId,
      questions.slice(0, 10).map((q) => answer(q, true)),
      'UTC',
    );
    expect(result.score).toEqual({ correct: 10, total: 20, percent: 50 });
  });

  it('adapts the difficulty of the next session', async () => {
    const first = await startSession(ctx, 'u1', 'daily');
    await completeSession(
      ctx,
      'u1',
      first.sessionId,
      first.questions.slice(0, 3).map((q) => answer(q, true)),
      'UTC',
    );
    const next = await startSession(ctx, 'u1', 'daily');
    expect(next.questions[0]?.difficulty).toBe(2);
  });

  it("refuses someone else's session (404) and a second completion (409)", async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'daily');
    const answers = [answer(questions[0]!, true)];
    await expect(completeSession(ctx, 'u2', sessionId, answers, 'UTC')).rejects.toMatchObject({
      code: 'back.game.session_not_found',
    });
    await completeSession(ctx, 'u1', sessionId, answers, 'UTC');
    await expect(completeSession(ctx, 'u1', sessionId, answers, 'UTC')).rejects.toMatchObject({
      code: 'back.game.session_completed',
    });
  });

  it('refuses unknown or duplicate questions (400)', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'daily');
    const a = answer(questions[0]!, true);
    await expect(
      completeSession(ctx, 'u1', sessionId, [{ ...a, questionId: 'nope' }], 'UTC'),
    ).rejects.toMatchObject({ code: 'back.game.unknown_question' });
    await expect(completeSession(ctx, 'u1', sessionId, [a, a], 'UTC')).rejects.toMatchObject({
      code: 'back.game.unknown_question',
    });
  });
});

describe('modes added in step 6', () => {
  it('placement sets the starting difficulty from the score', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'placement');
    await completeSession(
      ctx,
      'u1',
      sessionId,
      questions.map((q) => answer(q, true)),
      'UTC',
    );
    const next = await startSession(ctx, 'u1', 'daily');
    expect(next.questions.every((q) => q.difficulty === 3)).toBe(true);
  });

  it('training needs a category', async () => {
    await expect(startSession(ctx, 'u1', 'training')).rejects.toMatchObject({
      code: 'back.game.category_required',
    });
    const s = await startSession(ctx, 'u1', 'training', { category: 'verbal' });
    expect(s.questions.every((q) => q.category === 'verbal')).toBe(true);
  });

  it('full test asks the quota first', async () => {
    const asked: string[] = [];
    await startSession(ctx, 'u1', 'full_test', {
      consumeFullTest: async (userId) => void asked.push(userId),
    });
    expect(asked).toEqual(['u1']);
    await expect(
      startSession(ctx, 'u1', 'full_test', {
        consumeFullTest: async () => {
          throw new CodedError('back.entitlements.quota_exceeded', 'No full test left this week');
        },
      }),
    ).rejects.toMatchObject({ code: 'back.entitlements.quota_exceeded' });
  });
});

describe('readExplanation (F14)', () => {
  it('publishes explanation.read once per question', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'daily');
    const q = questions[0]!;
    const reads: AppEvent[] = [];
    ctx.bus.subscribe('explanation.read', (e) => void reads.push(e));

    expect(await readExplanation(ctx, 'u1', sessionId, q.id)).toEqual({ awarded: true });
    expect(await readExplanation(ctx, 'u1', sessionId, q.id)).toEqual({ awarded: false });
    expect(reads).toEqual([
      { type: 'explanation.read', userId: 'u1', sessionId, questionId: q.id },
    ]);
  });

  it('works after the session is completed (correction screen)', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'daily');
    await completeSession(ctx, 'u1', sessionId, [answer(questions[0]!, false)], 'UTC');
    expect(await readExplanation(ctx, 'u1', sessionId, questions[0]!.id)).toEqual({
      awarded: true,
    });
  });

  it('404 for an unknown question or session', async () => {
    const { sessionId } = await startSession(ctx, 'u1', 'daily');
    await expect(readExplanation(ctx, 'u1', sessionId, 'nope')).rejects.toMatchObject({
      code: 'back.game.question_not_found',
    });
    await expect(readExplanation(ctx, 'u2', sessionId, 'nope')).rejects.toMatchObject({
      code: 'back.game.session_not_found',
    });
  });
});

describe('what the mockups need (step 5)', () => {
  it('placement summary gives the starting level', async () => {
    const { sessionId, questions } = await startSession(ctx, 'u1', 'placement');
    const result = await completeSession(
      ctx,
      'u1',
      sessionId,
      questions.slice(0, 4).map((q) => answer(q, true)),
      'UTC',
    );
    expect(result.startingLevel).toBe(2);
    const daily = await startSession(ctx, 'u1', 'daily');
    const other = await completeSession(ctx, 'u1', daily.sessionId, [], 'UTC');
    expect(other.startingLevel).toBeUndefined();
  });

  it('focus: the 2 categories the daily session favours, with their success rate', async () => {
    expect(await getFocus(ctx.store, 'u1')).toEqual({
      categories: [
        { category: 'sequence', rate: null },
        { category: 'verbal', rate: null },
      ],
    });
    const { sessionId, questions } = await startSession(ctx, 'u1', 'training', {
      category: 'numeric',
    });
    await completeSession(
      ctx,
      'u1',
      sessionId,
      questions.map((q, i) => answer(q, i < 5)),
      'UTC',
    );
    const t = await startSession(ctx, 'u1', 'training', { category: 'sequence' });
    await completeSession(
      ctx,
      'u1',
      t.sessionId,
      t.questions.map((q) => answer(q, true)),
      'UTC',
    );
    // verbal and deduction never played come first; then numeric at 50 %
    expect((await getFocus(ctx.store, 'u1')).categories.map((c) => c.category)).toEqual([
      'verbal',
      'deduction',
    ]);
    const v = await startSession(ctx, 'u1', 'training', { category: 'verbal' });
    await completeSession(
      ctx,
      'u1',
      v.sessionId,
      v.questions.map((q) => answer(q, true)),
      'UTC',
    );
    const d = await startSession(ctx, 'u1', 'training', { category: 'deduction' });
    await completeSession(
      ctx,
      'u1',
      d.sessionId,
      d.questions.map((q) => answer(q, true)),
      'UTC',
    );
    expect((await getFocus(ctx.store, 'u1')).categories[0]).toEqual({
      category: 'numeric',
      rate: 50,
    });
  });
});

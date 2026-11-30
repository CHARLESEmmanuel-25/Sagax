import type {
  AnswerInput,
  CategoryScore,
  CreateSessionResponse,
  Mode,
  SessionSummary,
} from '@sagax/shared';
import { CATEGORIES } from '@sagax/shared';
import { AppError } from '../../core/errors.ts';
import { INITIAL_DIFFICULTY, nextDifficulty } from '../questions/index.ts';
import { buildBatch, emptyStats, weakestCategories } from './batch.ts';
import type { GameContext, PlayerState } from './types.ts';

const newPlayer = (): PlayerState => ({ difficulty: INITIAL_DIFFICULTY, stats: emptyStats() });

/** Batch of questions with answers and explanations: the app grades locally, we re-grade at the end. */
export async function startSession(
  ctx: GameContext,
  userId: string,
  mode: Mode,
): Promise<CreateSessionResponse> {
  const player = (await ctx.store.getPlayer(userId)) ?? newPlayer();
  const questions = buildBatch(
    mode,
    player.difficulty.difficulty,
    weakestCategories(player.stats, ctx.rng),
    ctx.rng,
  );
  const session = {
    id: ctx.newId(),
    userId,
    mode,
    questions,
    createdAt: ctx.now().toISOString(),
    completedAt: null,
  };
  await ctx.store.saveSession(session);
  ctx.tracer.track('session_started', { mode });
  return { sessionId: session.id, mode, questions };
}

export type GameResult = Omit<SessionSummary, 'reward'>;

/** Grades the answers (the server is the reference), updates difficulty, publishes session.completed. */
export async function completeSession(
  ctx: GameContext,
  userId: string,
  sessionId: string,
  answers: AnswerInput[],
  timezone: string,
): Promise<GameResult> {
  const session = await ctx.store.getSession(sessionId);
  if (!session || session.userId !== userId) throw new AppError('not_found', 'Session not found');
  if (session.completedAt) throw new AppError('conflict', 'Session already completed');

  const byId = new Map(session.questions.map((q) => [q.id, q]));
  const seen = new Set<string>();
  const graded = answers.map((a) => {
    const question = byId.get(a.questionId);
    if (!question || seen.has(a.questionId))
      throw new AppError('invalid_input', 'Unknown or duplicate question');
    seen.add(a.questionId);
    return { question, correct: a.choiceIndex === question.answerIndex, timeMs: a.timeMs };
  });

  // Sprint: only what was reached counts. Other modes: unanswered = wrong.
  const counted = session.mode === 'sprint' ? graded.map((g) => g.question) : session.questions;
  const correct = graded.filter((g) => g.correct).length;
  const total = counted.length;
  const byCategory: CategoryScore[] = CATEGORIES.map((category) => ({
    category,
    correct: graded.filter((g) => g.correct && g.question.category === category).length,
    total: counted.filter((q) => q.category === category).length,
  })).filter((c) => c.total > 0);

  const player = (await ctx.store.getPlayer(userId)) ?? newPlayer();
  const stats = structuredClone(player.stats);
  for (const g of graded) {
    stats[g.question.category].answered++;
    if (g.correct) stats[g.question.category].correct++;
  }
  const difficulty = graded.reduce((d, g) => nextDifficulty(d, g.correct), player.difficulty);
  const completedAt = ctx.now().toISOString();

  await ctx.store.savePlayer(userId, { difficulty, stats });
  await ctx.store.saveSession({ ...session, completedAt });
  await ctx.bus.publish({
    type: 'session.completed',
    userId,
    sessionId,
    mode: session.mode,
    completedAt,
    timezone,
    total,
    answers: graded.map((g) => ({
      category: g.question.category,
      difficulty: g.question.difficulty,
      correct: g.correct,
      timeMs: g.timeMs,
    })),
  });

  return {
    sessionId,
    mode: session.mode,
    score: { correct, total, percent: total ? Math.round((100 * correct) / total) : 0 },
    byCategory,
  };
}

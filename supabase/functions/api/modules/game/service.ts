import type {
  AnswerInput,
  Focus,
  Category,
  CategoryScore,
  CreateSessionResponse,
  Mode,
  SessionSummary,
} from '@sagax/shared';
import { CATEGORIES } from '@sagax/shared';
import { CodedError } from '../../core/errors.ts';
import { INITIAL_DIFFICULTY, nextDifficulty } from '../questions/index.ts';
import { buildBatch, emptyStats, placementDifficulty, weakestCategories } from './batch.ts';
import type { GameContext, GameStore, PlayerState, StoredSession } from './types.ts';

const newPlayer = (): PlayerState => ({ difficulty: INITIAL_DIFFICULTY, stats: emptyStats() });

export type StartOptions = {
  category?: Category;
  /** Asked to entitlements before a full test; throws when the weekly quota is used. */
  consumeFullTest?: (userId: string) => Promise<void>;
};

/** Batch of questions with answers and explanations: the app grades locally, we re-grade at the end. */
export async function startSession(
  ctx: GameContext,
  userId: string,
  mode: Mode,
  options: StartOptions = {},
): Promise<CreateSessionResponse> {
  if (mode === 'training' && !options.category) {
    throw new CodedError('back.game.category_required', 'Training needs a category');
  }
  if (mode === 'full_test') await options.consumeFullTest?.(userId);

  const player = (await ctx.store.getPlayer(userId)) ?? newPlayer();
  const questions = buildBatch(
    mode,
    player.difficulty.difficulty,
    weakestCategories(player.stats),
    ctx.rng,
    options.category,
  );
  const session: StoredSession = {
    id: ctx.newId(),
    userId,
    mode,
    questions,
    createdAt: ctx.now().toISOString(),
    completedAt: null,
    explanationsRead: [],
  };
  await ctx.store.saveSession(session);
  ctx.tracer.track('session_started', { mode });
  return { sessionId: session.id, mode, questions };
}

export type GameResult = Omit<SessionSummary, 'reward'>;

async function ownSession(ctx: GameContext, userId: string, sessionId: string) {
  const session = await ctx.store.getSession(sessionId);
  if (!session || session.userId !== userId)
    throw new CodedError('back.game.session_not_found', 'Session not found');
  return session;
}

/** Grades the answers (the server is the reference), updates difficulty, publishes session.completed. */
export async function completeSession(
  ctx: GameContext,
  userId: string,
  sessionId: string,
  answers: AnswerInput[],
  timezone: string,
): Promise<GameResult> {
  const session = await ownSession(ctx, userId, sessionId);
  if (session.completedAt)
    throw new CodedError('back.game.session_completed', 'Session already completed');

  const byId = new Map(session.questions.map((q) => [q.id, q]));
  const seen = new Set<string>();
  const graded = answers.map((a) => {
    const question = byId.get(a.questionId);
    if (!question || seen.has(a.questionId)) {
      throw new CodedError('back.game.unknown_question', 'Unknown or duplicate question');
    }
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
  const difficulty =
    session.mode === 'placement'
      ? { difficulty: placementDifficulty(correct), streak: 0 }
      : graded.reduce((d, g) => nextDifficulty(d, g.correct), player.difficulty);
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
    ...(session.mode === 'placement' ? { startingLevel: difficulty.difficulty } : {}),
  };
}

/** Home screen: the categories the next daily session will favour, with their success rate. */
export async function getFocus(store: GameStore, userId: string): Promise<Focus> {
  const stats = (await store.getPlayer(userId))?.stats ?? emptyStats();
  return {
    categories: weakestCategories(stats).map((category) => {
      const { answered, correct } = stats[category];
      return { category, rate: answered ? Math.round((100 * correct) / answered) : null };
    }),
  };
}

/** F14: the first read of a question's explanation is rewarded (by engagement). */
export async function readExplanation(
  ctx: GameContext,
  userId: string,
  sessionId: string,
  questionId: string,
): Promise<{ awarded: boolean }> {
  const session = await ownSession(ctx, userId, sessionId);
  if (!session.questions.some((q) => q.id === questionId)) {
    throw new CodedError('back.game.question_not_found', 'Question not found');
  }
  if (session.explanationsRead.includes(questionId)) return { awarded: false };
  await ctx.store.saveSession({
    ...session,
    explanationsRead: [...session.explanationsRead, questionId],
  });
  await ctx.bus.publish({ type: 'explanation.read', userId, sessionId, questionId });
  return { awarded: true };
}

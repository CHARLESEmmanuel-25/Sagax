import type { Context, Handler } from 'hono';
import type { ExplanationReadResponse, SessionReward, SessionSummary } from '@sagax/shared';
import { CATEGORIES } from '@sagax/shared';
import { z } from 'zod';
import { CodedError } from '../../core/errors.ts';
import { parseBody, type AppEnv } from '../../core/http.ts';
import type { Rng } from '../questions/index.ts';
import { completeSession, getFocus, readExplanation, startSession } from './service.ts';
import type { GameContext, GameStore } from './types.ts';

const Timezone = z.string().min(1).max(64).optional();

const StartBody = z.object({
  mode: z.enum(['daily', 'sprint', 'full_test', 'training', 'placement']),
  category: z.enum(CATEGORIES).optional(),
  timezone: Timezone,
});

const CompleteBody = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1).max(64),
        choiceIndex: z.number().int().min(0).max(3),
        timeMs: z.number().int().min(0).max(3_600_000),
      }),
    )
    .max(100),
  timezone: Timezone,
});

const CURIOSITY_XP = 2;

export type GameDeps = {
  store: GameStore;
  /** Asked to engagement through its public API, once session.completed was handled. */
  getReward: (userId: string, sessionId: string) => Promise<SessionReward | null>;
  /** Asked to entitlements through its public API before a full test. */
  consumeFullTest: (userId: string, timezone: string) => Promise<void>;
  rng?: Rng;
};

export function createGameHttp(deps: GameDeps) {
  const ctx = (c: Context<AppEnv>): GameContext => ({
    store: deps.store,
    bus: c.get('bus'),
    tracer: c.get('tracer'),
    rng: deps.rng ?? Math.random,
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
  });

  const start: Handler<AppEnv> = async (c) => {
    const body = await parseBody(c.req, StartBody);
    const timezone = body.timezone ?? 'Europe/Paris';
    const session = await startSession(ctx(c), c.get('user').id, body.mode, {
      ...(body.category ? { category: body.category } : {}),
      consumeFullTest: (userId) => deps.consumeFullTest(userId, timezone),
    });
    return c.json(session, 201);
  };

  const complete: Handler<AppEnv> = async (c) => {
    const body = await parseBody(c.req, CompleteBody);
    const userId = c.get('user').id;
    const sessionId = c.req.param('id') ?? '';
    const result = await completeSession(
      ctx(c),
      userId,
      sessionId,
      body.answers,
      body.timezone ?? 'Europe/Paris',
    );
    const reward = await deps.getReward(userId, sessionId);
    if (!reward)
      throw new CodedError('back.game.reward_missing', 'No reward computed for this session');
    return c.json<SessionSummary>({ ...result, reward });
  };

  const explanationRead: Handler<AppEnv> = async (c) => {
    const user = c.get('user');
    if (user.isAnonymous)
      throw new CodedError(
        'back.identity.account_required',
        'Create an account to read explanations',
      );
    const { awarded } = await readExplanation(
      ctx(c),
      user.id,
      c.req.param('id') ?? '',
      c.req.param('questionId') ?? '',
    );
    return c.json<ExplanationReadResponse>({ awarded, xp: awarded ? CURIOSITY_XP : 0 });
  };

  /** GET /me/focus — open to anonymous players (home card « Priorité »). */
  const focus: Handler<AppEnv> = async (c) => c.json(await getFocus(deps.store, c.get('user').id));

  return { start, complete, explanationRead, focus };
}

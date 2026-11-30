import type { Context, Handler } from 'hono';
import type { SessionReward, SessionSummary } from '@sagax/shared';
import { z } from 'zod';
import { AppError } from '../../core/errors.ts';
import { parseBody, type AppEnv } from '../../core/http.ts';
import type { Rng } from '../questions/index.ts';
import { completeSession, startSession } from './service.ts';
import type { GameContext, GameStore } from './types.ts';

const StartBody = z.object({ mode: z.enum(['daily', 'sprint', 'full_test']) });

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
  timezone: z.string().min(1).max(64).optional(),
});

export type GameDeps = {
  store: GameStore;
  /** Asked to engagement through its public API, once session.completed was handled. */
  getReward: (userId: string, sessionId: string) => Promise<SessionReward | null>;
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
    const { mode } = await parseBody(c.req, StartBody);
    return c.json(await startSession(ctx(c), c.get('user').id, mode), 201);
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
    if (!reward) throw new AppError('invalid_config', 'No reward computed for this session');
    return c.json<SessionSummary>({ ...result, reward });
  };

  return { start, complete };
}

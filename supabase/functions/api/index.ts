import { Hono } from 'hono';
import { createClient } from '@supabase/supabase-js';
import type { HealthResponse } from '@sagax/shared';
import { loadConfig, type Config } from './core/config.ts';
import { createClientErrors } from './core/client-errors.ts';
import { CodedError } from './core/errors.ts';
import { createErrorHandler, requestBus, type AppEnv } from './core/http.ts';
import {
  createEngagement,
  createSupabaseEngagementStore,
  type EngagementStore,
} from './modules/engagement/index.ts';
import {
  createEntitlements,
  createSupabaseEntitlementsStore,
  type EntitlementsStore,
} from './modules/entitlements/index.ts';
import { createGameHttp, createSupabaseGameStore, type GameStore } from './modules/game/index.ts';
import {
  createIdentityHttp,
  createSupabaseIdentity,
  type IdentityDeps,
} from './modules/identity/index.ts';
import {
  createProgressHttp,
  createSupabaseProgressStore,
  type ProgressStore,
} from './modules/progress/index.ts';
import type { Rng } from './modules/questions/index.ts';
import {
  createConsoleAdapter,
  tracerMiddleware,
  type TraceAdapter,
} from './modules/tracer/index.ts';

type Deps = IdentityDeps & {
  adapter: TraceAdapter;
  logLevel: Config['logLevel'];
  gameStore: GameStore;
  engagementStore: EngagementStore;
  entitlementsStore: EntitlementsStore;
  progressStore: ProgressStore;
  revenueCatWebhookAuth?: string;
  rng?: Rng;
  /** Shown in every AppError (APP_VERSION). */
  appVersion?: string;
  /** Client error reports allowed per player per minute. */
  clientErrorLimit?: number;
};

export function createApp(deps: Deps) {
  const identity = createIdentityHttp(deps);
  const engagement = createEngagement(deps.engagementStore);
  const entitlements = createEntitlements(
    deps.entitlementsStore,
    deps.revenueCatWebhookAuth ? { revenueCatWebhookAuth: deps.revenueCatWebhookAuth } : {},
  );
  const progress = createProgressHttp({
    store: deps.progressStore,
    getEngagement: engagement.getView,
    isPremium: entitlements.isPremium,
  });
  const game = createGameHttp({
    store: deps.gameStore,
    getReward: engagement.getReward,
    consumeFullTest: entitlements.consumeFullTest,
    ...(deps.rng ? { rng: deps.rng } : {}),
  });

  const clientErrors = createClientErrors(
    deps.clientErrorLimit ? { limit: deps.clientErrorLimit } : {},
  );
  // One funnel for every error; stacks in the logs only in development (LOG_LEVEL=debug).
  const onError = createErrorHandler({
    appVersion: deps.appVersion ?? 'dev',
    withStack: deps.logLevel === 'debug',
  });

  const app = new Hono<AppEnv>().basePath('/api');
  app.use(tracerMiddleware({ adapter: deps.adapter, minLevel: deps.logLevel }));
  app.use(requestBus([engagement.subscribe, progress.subscribe]));
  app.onError(onError);
  app.notFound((c) => onError(new CodedError('back.core.route_not_found', 'Route not found'), c));

  app.get('/health', (c) => c.json<HealthResponse>({ status: 'ok' }));
  app.post('/webhooks/revenuecat', entitlements.revenueCatWebhook);

  app.get('/me', identity.requireUser, identity.getMe);
  app.post('/me/link', identity.requireUser, identity.link);
  app.delete('/me', identity.requireUser, identity.deleteMe);
  app.get('/me/engagement', identity.requireUser, engagement.view);
  app.get('/me/entitlements', identity.requireUser, entitlements.view);
  app.get('/me/focus', identity.requireUser, game.focus);
  app.put('/me/test-date', identity.requireUser, progress.setTestDate);
  app.get('/me/readiness', identity.requireUser, progress.readiness);
  app.get('/me/progress', identity.requireUser, progress.view);
  app.get('/me/stats', identity.requireUser, progress.stats);
  app.get('/me/plan', identity.requireUser, progress.plan);

  app.post('/client-errors', identity.requireUser, clientErrors.report);

  app.post('/sessions', identity.requireUser, game.start);
  app.post('/sessions/:id/complete', identity.requireUser, game.complete);
  app.post(
    '/sessions/:id/explanations/:questionId/read',
    identity.requireUser,
    game.explanationRead,
  );

  return app;
}

if (typeof Deno !== 'undefined') {
  const config = loadConfig((key) => Deno.env.get(key));
  const supabase = createClient(config.supabaseUrl, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  Deno.serve(
    createApp({
      adapter: createConsoleAdapter(),
      logLevel: config.logLevel,
      ...createSupabaseIdentity(supabase),
      gameStore: createSupabaseGameStore(supabase),
      engagementStore: createSupabaseEngagementStore(supabase),
      entitlementsStore: createSupabaseEntitlementsStore(supabase),
      progressStore: createSupabaseProgressStore(supabase),
      ...(config.appVersion ? { appVersion: config.appVersion } : {}),
      ...(config.revenueCatWebhookAuth
        ? { revenueCatWebhookAuth: config.revenueCatWebhookAuth }
        : {}),
    }).fetch,
  );
}

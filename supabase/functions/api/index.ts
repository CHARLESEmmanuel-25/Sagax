import { Hono } from 'hono';
import { createClient } from '@supabase/supabase-js';
import type { HealthResponse } from '@sagax/shared';
import { loadConfig, type Config } from './core/config.ts';
import { handleError, handleNotFound, requestBus, type AppEnv } from './core/http.ts';
import {
  createIdentityHttp,
  createSupabaseIdentity,
  type IdentityDeps,
} from './modules/identity/index.ts';
import {
  createConsoleAdapter,
  tracerMiddleware,
  type TraceAdapter,
} from './modules/tracer/index.ts';

type Deps = { adapter: TraceAdapter; logLevel: Config['logLevel'] } & IdentityDeps;

export function createApp(deps: Deps) {
  const identity = createIdentityHttp(deps);

  const app = new Hono<AppEnv>().basePath('/api');
  app.use(tracerMiddleware({ adapter: deps.adapter, minLevel: deps.logLevel }));
  app.use(requestBus);
  app.onError(handleError);
  app.notFound(handleNotFound);

  app.get('/health', (c) => c.json<HealthResponse>({ status: 'ok' }));

  app.get('/me', identity.requireUser, identity.getMe);
  app.post('/me/link', identity.requireUser, identity.link);
  app.delete('/me', identity.requireUser, identity.deleteMe);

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
    }).fetch,
  );
}

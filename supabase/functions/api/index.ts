import { Hono } from 'hono';
import type { HealthResponse } from '@sagax/shared';
import { loadConfig, type Config } from './core/config.ts';
import { handleError, handleNotFound, requestBus, type AppEnv } from './core/http.ts';
import {
  createConsoleAdapter,
  tracerMiddleware,
  type TraceAdapter,
} from './modules/tracer/index.ts';

export function createApp(deps: { adapter: TraceAdapter; logLevel: Config['logLevel'] }) {
  const app = new Hono<AppEnv>().basePath('/api');
  app.use(tracerMiddleware({ adapter: deps.adapter, minLevel: deps.logLevel }));
  app.use(requestBus);
  app.onError(handleError);
  app.notFound(handleNotFound);

  app.get('/health', (c) => c.json<HealthResponse>({ status: 'ok' }));

  return app;
}

if (typeof Deno !== 'undefined') {
  const config = loadConfig((key) => Deno.env.get(key));
  Deno.serve(createApp({ adapter: createConsoleAdapter(), logLevel: config.logLevel }).fetch);
}

import type { MiddlewareHandler } from 'hono';
import { createTracer, type Level, type TraceAdapter, type Tracer } from './tracer.ts';

export type TracerEnv = { Variables: { tracer: Tracer; requestId: string } };

const VALID_REQUEST_ID = /^[\w-]{1,64}$/;

/** Gives each request its tracer (bound to x-request-id) and traces the route as a span. */
export function tracerMiddleware(options: {
  adapter: TraceAdapter;
  minLevel: Level;
}): MiddlewareHandler<TracerEnv> {
  return async (c, next) => {
    const header = c.req.header('x-request-id');
    const requestId = header && VALID_REQUEST_ID.test(header) ? header : crypto.randomUUID();
    const tracer = createTracer({ ...options, requestId });
    c.set('requestId', requestId);
    c.set('tracer', tracer);

    const start = performance.now();
    await next();
    c.header('x-request-id', requestId);
    options.adapter.emit({
      ts: new Date().toISOString(),
      requestId,
      kind: 'span',
      name: `${c.req.method} ${c.req.routePath}`, // route pattern, not the raw URL
      ok: c.res.status < 500,
      durationMs: performance.now() - start,
      attrs: { status: c.res.status },
    });
  };
}

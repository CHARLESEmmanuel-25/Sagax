import type { ErrorHandler, MiddlewareHandler, NotFoundHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AuthUser } from '../modules/identity/index.ts';
import type { Tracer, TracerEnv } from '../modules/tracer/index.ts';
import { createEventBus, type EventBus } from './events.ts';
import { AppError, toErrorResponse } from './errors.ts';

/** `user` is set by identity's requireUser on protected routes only. */
export type AppEnv = { Variables: TracerEnv['Variables'] & { bus: EventBus; user: AuthUser } };

export type Subscriber = (bus: EventBus, tracer: Tracer) => void;

/** One event bus per request, its handlers traced, modules subscribed. */
export const requestBus =
  (subscribers: Subscriber[]): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const bus = createEventBus(c.get('tracer'));
    for (const subscribe of subscribers) subscribe(bus, c.get('tracer'));
    c.set('bus', bus);
    await next();
  };

/** Reads and validates a JSON body; any problem is a 400. */
export async function parseBody<T>(
  request: { json(): Promise<unknown> },
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } },
): Promise<T> {
  const body = await request.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new AppError('invalid_input', 'Invalid request body');
  return parsed.data;
}

export const handleError: ErrorHandler<AppEnv> = (err, c) => {
  const { status, body } = toErrorResponse(err);
  // 5xx = our bug → error. 4xx = an expected refusal (auth, quota, validation) → info.
  if (status >= 500) c.get('tracer').error(err, { route: c.req.routePath });
  else c.get('tracer').log('info', 'request refused', { status, code: body.error.code });
  return c.json(body, status as ContentfulStatusCode);
};

export const handleNotFound: NotFoundHandler<AppEnv> = (c) =>
  handleError(new AppError('not_found', 'Route not found'), c);

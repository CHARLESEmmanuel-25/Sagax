import type { ErrorHandler, MiddlewareHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AuthUser } from '../modules/identity/index.ts';
import type { Tracer, TracerEnv } from '../modules/tracer/index.ts';
import { createEventBus, type EventBus } from './events.ts';
import { CodedError, toAppError, toErrorResponse } from './errors.ts';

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
  if (!parsed.success) throw new CodedError('back.core.invalid_input', 'Invalid request body');
  return parsed.data;
}

/**
 * The back's one error funnel (app.onError): every error, expected or not, becomes an AppError
 * logged with source back, and the front gets { code, message, requestId } with the right status.
 * 5xx = our bug → error. 4xx = an expected refusal (anonymous, quota, validation) → info.
 */
export function createErrorHandler(options: {
  appVersion: string;
  withStack: boolean;
}): ErrorHandler<AppEnv> {
  return (err, c) => {
    const requestId = c.get('requestId');
    const { status, body } = toErrorResponse(err, requestId);
    const appError = toAppError(err, { ...options, requestId, route: c.req.routePath });
    c.get('tracer').report(appError, status >= 500 ? 'error' : 'info');
    return c.json(body, status as ContentfulStatusCode);
  };
}

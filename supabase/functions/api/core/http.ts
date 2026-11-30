import type { ErrorHandler, MiddlewareHandler, NotFoundHandler } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { AuthUser } from '../modules/identity/index.ts';
import type { TracerEnv } from '../modules/tracer/index.ts';
import { createEventBus, type EventBus } from './events.ts';
import { AppError, toErrorResponse } from './errors.ts';

/** `user` is set by identity's requireUser on protected routes only. */
export type AppEnv = { Variables: TracerEnv['Variables'] & { bus: EventBus; user: AuthUser } };

/** One event bus per request, its handlers traced. */
export const requestBus: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('bus', createEventBus(c.get('tracer')));
  await next();
};

export const handleError: ErrorHandler<AppEnv> = (err, c) => {
  const { status, body } = toErrorResponse(err);
  if (status >= 500) c.get('tracer').error(err, { route: c.req.routePath });
  return c.json(body, status as ContentfulStatusCode);
};

export const handleNotFound: NotFoundHandler<AppEnv> = (c) =>
  handleError(new AppError('not_found', 'Route not found'), c);

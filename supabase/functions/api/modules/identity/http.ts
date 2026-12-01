import type { Context, Handler, MiddlewareHandler } from 'hono';
import { CodedError } from '../../core/errors.ts';
import type { AppEnv } from '../../core/http.ts';
import { deleteAccount, ensureProfile, syncLinkedAccount } from './service.ts';
import type { IdentityContext, IdentityDeps } from './types.ts';

/** Hono handlers for the identity routes. index.ts only wires them to paths. */
export function createIdentityHttp(deps: IdentityDeps) {
  const ctx = (c: Context<AppEnv>): IdentityContext => ({
    ...deps,
    tracer: c.get('tracer'),
    bus: c.get('bus'),
    now: () => new Date(),
  });

  const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
    const token = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1];
    const user = token ? await deps.auth.getUser(token) : null;
    if (!user) throw new CodedError('back.identity.unauthorized', 'Missing or invalid token');
    c.set('user', user);
    await next();
  };

  const getMe: Handler<AppEnv> = async (c) => c.json(await ensureProfile(ctx(c), c.get('user')));

  const link: Handler<AppEnv> = async (c) => c.json(await syncLinkedAccount(ctx(c), c.get('user')));

  const deleteMe: Handler<AppEnv> = async (c) => {
    await deleteAccount(ctx(c), c.get('user').id);
    return c.body(null, 204);
  };

  return { requireUser, getMe, link, deleteMe };
}

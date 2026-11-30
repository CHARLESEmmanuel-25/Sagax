import type { Handler } from 'hono';
import type { AppEnv } from '../../core/http.ts';
import { consumeFullTest, getEntitlements } from './service.ts';
import type { EntitlementsStore } from './types.ts';

export function createEntitlements(store: EntitlementsStore) {
  /** GET /me/entitlements?timezone=… */
  const view: Handler<AppEnv> = async (c) =>
    c.json(
      await getEntitlements(
        store,
        c.get('user').id,
        new Date(),
        c.req.query('timezone') ?? 'Europe/Paris',
      ),
    );

  return {
    view,
    isPremium: async (userId: string) =>
      (await getEntitlements(store, userId, new Date(), 'UTC')).premium,
    consumeFullTest: (userId: string, timezone: string) =>
      consumeFullTest(store, userId, new Date(), timezone),
  };
}

import type { Handler } from 'hono';
import { CodedError } from '../../core/errors.ts';
import type { AppEnv } from '../../core/http.ts';
import { authorized, toPremiumUpdate } from './revenuecat.ts';
import { consumeFullTest, getEntitlements } from './service.ts';
import type { EntitlementsStore } from './types.ts';

export function createEntitlements(
  store: EntitlementsStore,
  options: { revenueCatWebhookAuth?: string } = {},
) {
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

  /** POST /webhooks/revenuecat — authenticated by the shared secret, not by a user token. */
  const revenueCatWebhook: Handler<AppEnv> = async (c) => {
    if (!authorized(c.req.header('authorization'), options.revenueCatWebhookAuth)) {
      throw new CodedError('back.entitlements.webhook_unauthorized', 'Invalid webhook secret');
    }
    const outcome = toPremiumUpdate(await c.req.json().catch(() => undefined));
    const tracer = c.get('tracer');
    switch (outcome.kind) {
      case 'invalid':
        throw new CodedError('back.entitlements.invalid_event', 'Invalid RevenueCat event');
      case 'ignored':
        tracer.log('info', 'revenuecat event ignored', { reason: outcome.reason });
        // 200 so that RevenueCat does not retry an event we will never use.
        return c.json({ status: 'ignored', reason: outcome.reason });
      case 'update': {
        const { userId, ...update } = outcome;
        const applied = await store.setPremium(userId, update);
        tracer.track('premium_updated', { trial: update.isTrial, applied });
        return c.json(
          applied ? { status: 'applied' } : { status: 'ignored', reason: 'older_event' },
        );
      }
    }
  };

  return {
    view,
    revenueCatWebhook,
    isPremium: async (userId: string) =>
      (await getEntitlements(store, userId, new Date(), 'UTC')).premium,
    consumeFullTest: (userId: string, timezone: string) =>
      consumeFullTest(store, userId, new Date(), timezone),
  };
}

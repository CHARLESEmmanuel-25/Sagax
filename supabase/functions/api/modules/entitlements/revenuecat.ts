// RevenueCat webhook → Premium period. RevenueCat verifies the purchase with Apple; we only
// mirror what it tells us. The app must log in to RevenueCat with the Supabase user id.
import { z } from 'zod';

const Body = z.object({
  event: z.looseObject({
    type: z.string(),
    app_user_id: z.string(),
    period_type: z.string().optional(),
    expiration_at_ms: z.number().nullable().optional(),
    event_timestamp_ms: z.number().optional(),
  }),
});

export type PremiumUpdate = {
  premiumUntil: string;
  isTrial: boolean;
  /** When RevenueCat produced the event: an older event never overwrites a newer one. */
  eventAt: string;
};

export type WebhookOutcome =
  | ({ kind: 'update'; userId: string } & PremiumUpdate)
  | { kind: 'ignored'; reason: string }
  | { kind: 'invalid' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function toPremiumUpdate(body: unknown): WebhookOutcome {
  const parsed = Body.safeParse(body);
  if (!parsed.success) return { kind: 'invalid' };
  const e = parsed.data.event;
  if (e.type === 'TEST') return { kind: 'ignored', reason: 'test_event' };
  if (e.type === 'TRANSFER') return { kind: 'ignored', reason: 'transfer_not_handled' };
  if (!UUID.test(e.app_user_id)) return { kind: 'ignored', reason: 'unknown_app_user' };
  if (e.expiration_at_ms == null) return { kind: 'ignored', reason: 'no_expiration' };
  if (e.event_timestamp_ms === undefined) return { kind: 'ignored', reason: 'no_timestamp' };
  // Every subscription event carries the current expiration: it is the truth (refunds and
  // expirations included), whatever the event type.
  return {
    kind: 'update',
    userId: e.app_user_id,
    premiumUntil: new Date(e.expiration_at_ms).toISOString(),
    isTrial: e.period_type === 'TRIAL',
    eventAt: new Date(e.event_timestamp_ms).toISOString(),
  };
}

/** Constant-time comparison of the Authorization header with the configured value. */
export function authorized(header: string | undefined, secret: string | undefined): boolean {
  if (!secret || header === undefined || header.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= header.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
}

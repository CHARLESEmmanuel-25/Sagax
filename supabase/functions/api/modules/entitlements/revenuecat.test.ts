import { describe, expect, it } from 'vitest';
import { authorized, toPremiumUpdate } from './revenuecat.ts';

const USER = '6f1c2d3e-4b5a-4c6d-8e7f-901234567890';
const event = (e: Record<string, unknown>) => ({
  api_version: '1.0',
  event: {
    type: 'INITIAL_PURCHASE',
    app_user_id: USER,
    period_type: 'NORMAL',
    expiration_at_ms: Date.parse('2027-01-01T00:00:00Z'),
    event_timestamp_ms: Date.parse('2026-12-01T00:00:00Z'),
    ...e,
  },
});

describe('toPremiumUpdate', () => {
  it('purchase: Premium until the expiration', () => {
    expect(toPremiumUpdate(event({}))).toEqual({
      kind: 'update',
      userId: USER,
      premiumUntil: '2027-01-01T00:00:00.000Z',
      isTrial: false,
      eventAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('trial', () => {
    expect(toPremiumUpdate(event({ period_type: 'TRIAL' }))).toMatchObject({
      kind: 'update',
      isTrial: true,
    });
  });

  it.each([
    'RENEWAL',
    'CANCELLATION',
    'UNCANCELLATION',
    'EXPIRATION',
    'BILLING_ISSUE',
    'PRODUCT_CHANGE',
  ])('%s: the expiration RevenueCat sends is the truth', (type) => {
    const past = Date.parse('2026-12-01T00:00:00Z');
    expect(toPremiumUpdate(event({ type, expiration_at_ms: past }))).toMatchObject({
      kind: 'update',
      premiumUntil: '2026-12-01T00:00:00.000Z',
    });
  });

  it.each([
    [{ type: 'TEST' }, 'test_event'],
    [{ type: 'TRANSFER' }, 'transfer_not_handled'],
    [{ app_user_id: '$RCAnonymousID:abc' }, 'unknown_app_user'],
    [{ expiration_at_ms: null }, 'no_expiration'],
  ])('ignored: %j → %s', (e, reason) => {
    expect(toPremiumUpdate(event(e))).toEqual({ kind: 'ignored', reason });
  });

  it('rejects a malformed body', () => {
    expect(toPremiumUpdate({ nope: 1 })).toEqual({ kind: 'invalid' });
  });
});

describe('authorized (shared secret in the Authorization header)', () => {
  it('exact match only', () => {
    expect(authorized('Bearer s3cret', 'Bearer s3cret')).toBe(true);
    expect(authorized('Bearer s3cre', 'Bearer s3cret')).toBe(false);
    expect(authorized(undefined, 'Bearer s3cret')).toBe(false);
  });

  it('always refused when no secret is configured', () => {
    expect(authorized('', undefined)).toBe(false);
    expect(authorized(undefined, undefined)).toBe(false);
  });
});

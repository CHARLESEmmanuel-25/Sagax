import { describe, expect, it } from 'vitest';
import { consumeFullTest, getEntitlements } from './service.ts';
import { createMemoryEntitlementsStore } from './testing.ts';

const monday = new Date('2026-11-30T09:00:00Z');
const sunday = new Date('2026-12-06T20:00:00Z');
const nextMonday = new Date('2026-12-07T09:00:00Z');

describe('full test quota (F17, F33)', () => {
  it('free: 1 full test per week', async () => {
    const store = createMemoryEntitlementsStore();
    expect(await getEntitlements(store, 'u1', monday, 'Europe/Paris')).toMatchObject({
      premium: false,
      fullTestsLeft: 1,
    });

    await consumeFullTest(store, 'u1', monday, 'Europe/Paris');
    expect(await getEntitlements(store, 'u1', sunday, 'Europe/Paris')).toMatchObject({
      premium: false,
      fullTestsLeft: 0,
    });
    await expect(consumeFullTest(store, 'u1', sunday, 'Europe/Paris')).rejects.toMatchObject({
      code: 'back.entitlements.quota_exceeded',
    });

    expect((await getEntitlements(store, 'u1', nextMonday, 'Europe/Paris')).fullTestsLeft).toBe(1);
  });

  it('premium: unlimited while active', async () => {
    const store = createMemoryEntitlementsStore({ u1: '2026-12-31T00:00:00Z' });
    for (let i = 0; i < 5; i++) await consumeFullTest(store, 'u1', monday, 'UTC');
    expect(await getEntitlements(store, 'u1', monday, 'UTC')).toMatchObject({
      premium: true,
      fullTestsLeft: null,
    });
  });

  it('premium expired: back to the free quota', async () => {
    const store = createMemoryEntitlementsStore({ u1: '2026-11-01T00:00:00Z' });
    expect(await getEntitlements(store, 'u1', monday, 'UTC')).toMatchObject({
      premium: false,
      fullTestsLeft: 1,
    });
  });
});

describe('setPremium (from RevenueCat)', () => {
  it('trial then paid, and an older event never overwrites a newer one', async () => {
    const store = createMemoryEntitlementsStore();
    const at = (iso: string) => new Date(iso);
    expect(
      await store.setPremium('u1', {
        premiumUntil: '2026-12-08T00:00:00Z',
        isTrial: true,
        eventAt: '2026-12-01T00:00:00Z',
      }),
    ).toBe(true);
    expect(await getEntitlements(store, 'u1', at('2026-12-02T00:00:00Z'), 'UTC')).toEqual({
      premium: true,
      trial: true,
      premiumUntil: '2026-12-08T00:00:00Z',
      fullTestsLeft: null,
    });

    await store.setPremium('u1', {
      premiumUntil: '2027-01-08T00:00:00Z',
      isTrial: false,
      eventAt: '2026-12-08T00:00:00Z',
    });
    expect(
      await store.setPremium('u1', {
        premiumUntil: '2026-12-08T00:00:00Z',
        isTrial: true,
        eventAt: '2026-12-02T00:00:00Z',
      }),
    ).toBe(false);
    expect(await getEntitlements(store, 'u1', at('2026-12-20T00:00:00Z'), 'UTC')).toMatchObject({
      premium: true,
      trial: false,
    });
  });
});

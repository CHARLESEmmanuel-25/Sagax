import { describe, expect, it } from 'vitest';
import { consumeFullTest, getEntitlements } from './service.ts';
import { createMemoryEntitlementsStore } from './testing.ts';

const monday = new Date('2026-11-30T09:00:00Z');
const sunday = new Date('2026-12-06T20:00:00Z');
const nextMonday = new Date('2026-12-07T09:00:00Z');

describe('full test quota (F17, F33)', () => {
  it('free: 1 full test per week', async () => {
    const store = createMemoryEntitlementsStore();
    expect(await getEntitlements(store, 'u1', monday, 'Europe/Paris')).toEqual({
      premium: false,
      fullTestsLeft: 1,
    });

    await consumeFullTest(store, 'u1', monday, 'Europe/Paris');
    expect(await getEntitlements(store, 'u1', sunday, 'Europe/Paris')).toEqual({
      premium: false,
      fullTestsLeft: 0,
    });
    await expect(consumeFullTest(store, 'u1', sunday, 'Europe/Paris')).rejects.toMatchObject({
      code: 'quota_exceeded',
    });

    expect((await getEntitlements(store, 'u1', nextMonday, 'Europe/Paris')).fullTestsLeft).toBe(1);
  });

  it('premium: unlimited while active', async () => {
    const store = createMemoryEntitlementsStore({ u1: '2026-12-31T00:00:00Z' });
    for (let i = 0; i < 5; i++) await consumeFullTest(store, 'u1', monday, 'UTC');
    expect(await getEntitlements(store, 'u1', monday, 'UTC')).toEqual({
      premium: true,
      fullTestsLeft: null,
    });
  });

  it('premium expired: back to the free quota', async () => {
    const store = createMemoryEntitlementsStore({ u1: '2026-11-01T00:00:00Z' });
    expect(await getEntitlements(store, 'u1', monday, 'UTC')).toEqual({
      premium: false,
      fullTestsLeft: 1,
    });
  });
});

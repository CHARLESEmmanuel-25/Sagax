// Test double for the entitlements store. Not exported from index.ts.
import type { PremiumUpdate } from './revenuecat.ts';
import type { EntitlementsStore } from './types.ts';

export function createMemoryEntitlementsStore(
  premiumUntil: Record<string, string> = {},
): EntitlementsStore {
  const premium = new Map<string, PremiumUpdate>(
    Object.entries(premiumUntil).map(([id, until]) => [
      id,
      { premiumUntil: until, isTrial: false, eventAt: new Date(0).toISOString() },
    ]),
  );
  const used = new Map<string, number>();
  return {
    getPremium: async (userId) => {
      const p = premium.get(userId);
      return p ? { premiumUntil: p.premiumUntil, isTrial: p.isTrial } : null;
    },
    setPremium: async (userId, update) => {
      const current = premium.get(userId);
      if (current && Date.parse(current.eventAt) > Date.parse(update.eventAt)) return false;
      premium.set(userId, update);
      return true;
    },
    getFullTestsUsed: async (userId, week) => used.get(`${userId}/${week}`) ?? 0,
    incrementFullTests: async (userId, week) =>
      void used.set(`${userId}/${week}`, (used.get(`${userId}/${week}`) ?? 0) + 1),
  };
}

// Test double for the entitlements store. Not exported from index.ts.
import type { EntitlementsStore } from './types.ts';

export function createMemoryEntitlementsStore(
  premiumUntil: Record<string, string> = {},
): EntitlementsStore {
  const used = new Map<string, number>();
  return {
    getPremiumUntil: async (userId) => premiumUntil[userId] ?? null,
    getFullTestsUsed: async (userId, week) => used.get(`${userId}/${week}`) ?? 0,
    incrementFullTests: async (userId, week) =>
      void used.set(`${userId}/${week}`, (used.get(`${userId}/${week}`) ?? 0) + 1),
  };
}

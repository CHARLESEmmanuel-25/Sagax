// Test double for the engagement store. Not exported from index.ts.
import type { SessionReward } from '@sagax/shared';
import type { EngagementState } from './rules.ts';
import type { EngagementStore } from './types.ts';

export function createMemoryEngagementStore(): EngagementStore {
  const states = new Map<string, EngagementState>();
  const rewards = new Map<string, { userId: string; reward: SessionReward }>();
  return {
    getState: async (userId) => structuredClone(states.get(userId) ?? null),
    saveState: async (userId, state) => void states.set(userId, structuredClone(state)),
    saveReward: async (userId, sessionId, reward) =>
      void rewards.set(sessionId, { userId, reward }),
    getReward: async (userId, sessionId) => {
      const row = rewards.get(sessionId);
      return row && row.userId === userId ? row.reward : null;
    },
  };
}

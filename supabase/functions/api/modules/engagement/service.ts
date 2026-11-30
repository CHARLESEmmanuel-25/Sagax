import type { SessionReward } from '@sagax/shared';
import type { Subscriber } from '../../core/http.ts';
import { applySession, INITIAL_STATE, localDay } from './rules.ts';
import type { EngagementStore } from './types.ts';

/** Engagement reacts to session.completed; game then asks for the reward through getReward. */
export function createEngagement(store: EngagementStore) {
  const subscribe: Subscriber = (bus, tracer) => {
    bus.subscribe('session.completed', async (event) => {
      const before = (await store.getState(event.userId)) ?? INITIAL_STATE;
      const day = localDay(event.completedAt, event.timezone);
      const { state, reward } = applySession(before, event, day);
      await store.saveState(event.userId, state);
      await store.saveReward(event.userId, event.sessionId, reward);
      tracer.track('session_completed', { mode: event.mode, xp: reward.xp.total });
    });
  };

  const getReward = (userId: string, sessionId: string): Promise<SessionReward | null> =>
    store.getReward(userId, sessionId);

  return { subscribe, getReward };
}

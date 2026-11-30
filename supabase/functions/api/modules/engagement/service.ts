import type { EngagementView, SessionReward } from '@sagax/shared';
import type { Handler } from 'hono';
import { localDay } from '../../core/dates.ts';
import type { AppEnv, Subscriber } from '../../core/http.ts';
import { applySession, CURIOSITY_XP, INITIAL_STATE } from './rules.ts';
import type { EngagementStore } from './types.ts';
import { viewState } from './view.ts';

/** Engagement reacts to game events; game then asks for the reward through getReward. */
export function createEngagement(store: EngagementStore) {
  // A state stored before a field existed gets that field's default.
  const load = async (userId: string) => ({ ...INITIAL_STATE, ...(await store.getState(userId)) });

  const subscribe: Subscriber = (bus, tracer) => {
    bus.subscribe('session.completed', async (event) => {
      const before = await load(event.userId);
      const day = localDay(event.completedAt, event.timezone);
      const { state, reward } = applySession(before, event, day);
      await store.saveState(event.userId, state);
      await store.saveReward(event.userId, event.sessionId, reward);
      tracer.track('session_completed', { mode: event.mode, xp: reward.xp.total });
    });

    bus.subscribe('explanation.read', async (event) => {
      const state = await load(event.userId);
      await store.saveState(event.userId, { ...state, xp: state.xp + CURIOSITY_XP });
    });
  };

  const getReward = (userId: string, sessionId: string): Promise<SessionReward | null> =>
    store.getReward(userId, sessionId);

  const getView = async (userId: string, timezone: string, now: Date): Promise<EngagementView> =>
    viewState(await load(userId), localDay(now.toISOString(), timezone));

  /** GET /me/engagement?timezone=… */
  const view: Handler<AppEnv> = async (c) =>
    c.json(await getView(c.get('user').id, c.req.query('timezone') ?? 'Europe/Paris', new Date()));

  return { subscribe, getReward, getView, view };
}

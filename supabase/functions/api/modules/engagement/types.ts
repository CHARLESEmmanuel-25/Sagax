import type { SessionReward } from '@sagax/shared';
import type { EngagementState } from './rules.ts';

export interface EngagementStore {
  getState(userId: string): Promise<EngagementState | null>;
  saveState(userId: string, state: EngagementState): Promise<void>;
  saveReward(userId: string, sessionId: string, reward: SessionReward): Promise<void>;
  /** null if unknown or owned by someone else. */
  getReward(userId: string, sessionId: string): Promise<SessionReward | null>;
}

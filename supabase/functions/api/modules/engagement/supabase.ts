import type { SessionReward } from '@sagax/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { EngagementState } from './rules.ts';
import type { EngagementStore } from './types.ts';

const check = <T>({ data, error }: { data: T; error: unknown }): T => {
  if (error) throw error;
  return data;
};

export function createSupabaseEngagementStore(client: SupabaseClient): EngagementStore {
  return {
    async getState(userId) {
      const row = check(
        await client
          .from('engagement_states')
          .select('state')
          .eq('user_id', userId)
          .maybeSingle<{ state: EngagementState }>(),
      );
      return row?.state ?? null;
    },
    async saveState(userId, state) {
      check(await client.from('engagement_states').upsert({ user_id: userId, state }));
    },
    async saveReward(userId, sessionId, reward) {
      check(
        await client
          .from('engagement_rewards')
          .insert({ session_id: sessionId, user_id: userId, reward }),
      );
    },
    async getReward(userId, sessionId) {
      const row = check(
        await client
          .from('engagement_rewards')
          .select('reward')
          .eq('session_id', sessionId)
          .eq('user_id', userId)
          .maybeSingle<{ reward: SessionReward }>(),
      );
      return row?.reward ?? null;
    },
  };
}

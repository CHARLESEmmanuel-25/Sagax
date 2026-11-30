import type { SupabaseClient } from '@supabase/supabase-js';
import type { GameStore, PlayerState, StoredSession } from './types.ts';

type PlayerRow = { user_id: string; state: PlayerState };
type SessionRow = {
  id: string;
  user_id: string;
  mode: StoredSession['mode'];
  questions: StoredSession['questions'];
  created_at: string;
  completed_at: string | null;
  explanations_read: string[];
};

const check = <T>({ data, error }: { data: T; error: unknown }): T => {
  if (error) throw error;
  return data;
};

export function createSupabaseGameStore(client: SupabaseClient): GameStore {
  return {
    async getPlayer(userId) {
      const row = check(
        await client
          .from('game_players')
          .select('state')
          .eq('user_id', userId)
          .maybeSingle<Pick<PlayerRow, 'state'>>(),
      );
      return row?.state ?? null;
    },
    async savePlayer(userId, state) {
      check(await client.from('game_players').upsert({ user_id: userId, state }));
    },
    async getSession(id) {
      const row = check(
        await client.from('game_sessions').select('*').eq('id', id).maybeSingle<SessionRow>(),
      );
      return row
        ? {
            id: row.id,
            userId: row.user_id,
            mode: row.mode,
            questions: row.questions,
            createdAt: row.created_at,
            completedAt: row.completed_at,
            explanationsRead: row.explanations_read,
          }
        : null;
    },
    async saveSession(s) {
      check(
        await client.from('game_sessions').upsert({
          id: s.id,
          user_id: s.userId,
          mode: s.mode,
          questions: s.questions,
          created_at: s.createdAt,
          completed_at: s.completedAt,
          explanations_read: s.explanationsRead,
        }),
      );
    },
  };
}

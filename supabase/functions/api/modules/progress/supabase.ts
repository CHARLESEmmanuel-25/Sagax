import type { SupabaseClient } from '@supabase/supabase-js';
import type { DayRecord } from './rules.ts';
import type { ProgressStore } from './types.ts';

const check = <T>({ data, error }: { data: T; error: unknown }): T => {
  if (error) throw error;
  return data;
};

export function createSupabaseProgressStore(client: SupabaseClient): ProgressStore {
  return {
    async getTestDate(userId) {
      const row = check(
        await client
          .from('progress_profiles')
          .select('test_date')
          .eq('user_id', userId)
          .maybeSingle<{ test_date: string | null }>(),
      );
      return row?.test_date ?? null;
    },
    async setTestDate(userId, date) {
      check(await client.from('progress_profiles').upsert({ user_id: userId, test_date: date }));
    },
    async getDays(userId, from, to) {
      const rows = check(
        await client
          .from('progress_days')
          .select('record')
          .eq('user_id', userId)
          .gte('day', from)
          .lte('day', to)
          .returns<{ record: DayRecord }[]>(),
      );
      return (rows ?? []).map((r) => r.record);
    },
    async saveDay(userId, record) {
      check(
        await client.from('progress_days').upsert({ user_id: userId, day: record.day, record }),
      );
    },
  };
}

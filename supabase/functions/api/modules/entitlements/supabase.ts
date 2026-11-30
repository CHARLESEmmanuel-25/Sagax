import type { SupabaseClient } from '@supabase/supabase-js';
import type { EntitlementsStore } from './types.ts';

const check = <T>({ data, error }: { data: T; error: unknown }): T => {
  if (error) throw error;
  return data;
};

export function createSupabaseEntitlementsStore(client: SupabaseClient): EntitlementsStore {
  const usage = async (userId: string, week: string) => {
    const row = check(
      await client
        .from('entitlements_usage')
        .select('full_tests')
        .eq('user_id', userId)
        .eq('week', week)
        .maybeSingle<{ full_tests: number }>(),
    );
    return row?.full_tests ?? 0;
  };
  return {
    async getPremiumUntil(userId) {
      const row = check(
        await client
          .from('entitlements_premium')
          .select('premium_until')
          .eq('user_id', userId)
          .maybeSingle<{ premium_until: string }>(),
      );
      return row?.premium_until ?? null;
    },
    getFullTestsUsed: usage,
    async incrementFullTests(userId, week) {
      // Read then write: a rare double start in the same instant could slip through (accepted for the MVP).
      const fullTests = (await usage(userId, week)) + 1;
      check(
        await client
          .from('entitlements_usage')
          .upsert({ user_id: userId, week, full_tests: fullTests }),
      );
    },
  };
}

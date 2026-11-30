import type { SupabaseClient } from '@supabase/supabase-js';
import type { EntitlementsStore } from './types.ts';

const check = <T>({ data, error }: { data: T; error: unknown }): T => {
  if (error) throw error;
  return data;
};

type PremiumRow = { premium_until: string; is_trial: boolean; last_event_at: string | null };

export function createSupabaseEntitlementsStore(client: SupabaseClient): EntitlementsStore {
  const premiumRow = async (userId: string) =>
    check(
      await client
        .from('entitlements_premium')
        .select('premium_until, is_trial, last_event_at')
        .eq('user_id', userId)
        .maybeSingle<PremiumRow>(),
    );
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
    async getPremium(userId) {
      const row = await premiumRow(userId);
      return row ? { premiumUntil: row.premium_until, isTrial: row.is_trial } : null;
    },
    async setPremium(userId, update) {
      // Read then write: two events for the same player at the same instant are not expected.
      const row = await premiumRow(userId);
      if (row?.last_event_at && Date.parse(row.last_event_at) > Date.parse(update.eventAt)) {
        return false;
      }
      check(
        await client.from('entitlements_premium').upsert({
          user_id: userId,
          premium_until: update.premiumUntil,
          is_trial: update.isTrial,
          last_event_at: update.eventAt,
        }),
      );
      return true;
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

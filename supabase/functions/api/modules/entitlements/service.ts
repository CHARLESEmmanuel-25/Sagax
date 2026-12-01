import type { Entitlements } from '@sagax/shared';
import { isoWeek, localDay } from '../../core/dates.ts';
import { CodedError } from '../../core/errors.ts';
import type { EntitlementsStore } from './types.ts';

export const FREE_FULL_TESTS_PER_WEEK = 1;

const weekOf = (now: Date, timezone: string) => isoWeek(localDay(now.toISOString(), timezone));

export async function getEntitlements(
  store: EntitlementsStore,
  userId: string,
  now: Date,
  timezone: string,
): Promise<Entitlements> {
  const p = await store.getPremium(userId);
  if (p && Date.parse(p.premiumUntil) > now.getTime()) {
    return { premium: true, trial: p.isTrial, premiumUntil: p.premiumUntil, fullTestsLeft: null };
  }
  const used = await store.getFullTestsUsed(userId, weekOf(now, timezone));
  return {
    premium: false,
    trial: false,
    premiumUntil: p?.premiumUntil ?? null,
    fullTestsLeft: Math.max(0, FREE_FULL_TESTS_PER_WEEK - used),
  };
}

/** Counted when the test starts: a test abandoned halfway still counts. */
export async function consumeFullTest(
  store: EntitlementsStore,
  userId: string,
  now: Date,
  timezone: string,
): Promise<void> {
  const { premium, fullTestsLeft } = await getEntitlements(store, userId, now, timezone);
  if (!premium && fullTestsLeft === 0) {
    throw new CodedError('back.entitlements.quota_exceeded', 'No free full test left this week');
  }
  await store.incrementFullTests(userId, weekOf(now, timezone));
}

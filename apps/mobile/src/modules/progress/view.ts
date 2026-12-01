import type { CategoryStatsView, EngagementView, Readiness } from '@sagax/shared';
import { ApiError } from '../api/index.ts';
import { CATEGORY_LABELS } from '../game/index.ts';

/** Category stats are for registered Premium players: refused = locked card, not an error. */
export const statsLocked = (err: unknown) =>
  err instanceof ApiError &&
  (err.code === 'back.identity.account_required' ||
    err.code === 'back.entitlements.premium_required');

export type ProgressScreen = {
  level: number;
  /** Readiness score /100, null without a test date. */
  readiness: number | null;
  /** null = locked (Premium only). */
  categories: { label: string; rate: number | null }[] | null;
  numbers: { value: string; label: string }[];
  medals: { id: string; title: string; earned: boolean }[];
  medalCount: string;
};

/** Progress screen numbers, straight from the back (stats = null when not Premium). */
export function buildProgress(
  e: EngagementView,
  readiness: Readiness,
  stats: CategoryStatsView | null,
): ProgressScreen {
  const earned = e.medals.filter((m) => m.earned);
  return {
    level: e.level.level,
    readiness: readiness.testDate ? readiness.score : null,
    categories: stats
      ? [...stats]
          .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1))
          .map((c) => ({ label: CATEGORY_LABELS[c.category], rate: c.rate }))
      : null,
    numbers: [
      { value: String(e.totalCorrect), label: 'bonnes réponses' },
      {
        value: String(e.streak.days),
        label: e.streak.days > 1 ? 'jours de série' : 'jour de série',
      },
      { value: String(e.sprintRecord), label: 'record sprint' },
    ],
    medals: [...earned, ...e.medals.filter((m) => !m.earned)].map(({ id, title, earned }) => ({
      id,
      title,
      earned,
    })),
    medalCount: `${earned.length}/${e.medals.length}`,
  };
}

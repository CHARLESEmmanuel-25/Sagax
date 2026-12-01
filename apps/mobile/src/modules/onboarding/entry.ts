import type { EngagementView } from '@sagax/shared';

export type EntryResult = { ok: true; engagement: EngagementView } | { ok: false };

/** New player (no « Premier pas » yet) → Bienvenue; back down → error screen, never the Bienvenue. */
export function entryRoute(result: EntryResult): '/onboarding' | '/home' | 'error' {
  if (!result.ok) return 'error';
  return result.engagement.medals.some((m) => m.id === 'first_step' && m.earned)
    ? '/home'
    : '/onboarding';
}

import type { EngagementView } from '@sagax/shared';
import { describe, expect, it } from 'vitest';
import { entryRoute } from './entry.ts';

const engagement = (firstStep: boolean) =>
  ({
    medals: [{ id: 'first_step', title: 'Premier pas', description: '', earned: firstStep }],
  }) as unknown as EngagementView;

describe('entry: where the app opens', () => {
  it('a new player (no « Premier pas » medal) → Bienvenue', () => {
    expect(entryRoute({ ok: true, engagement: engagement(false) })).toBe('/onboarding');
  });
  it('a player who did the placement → home', () => {
    expect(entryRoute({ ok: true, engagement: engagement(true) })).toBe('/home');
  });
  it('the back is down → error screen, never the Bienvenue', () => {
    expect(entryRoute({ ok: false })).toBe('error');
  });
});

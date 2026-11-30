import { describe, expect, it } from 'vitest';
import { fromRow, toAuthUser, toRow } from './supabase.ts';

describe('Supabase mapping', () => {
  it('maps an anonymous Supabase user', () => {
    expect(toAuthUser({ id: 'u1', is_anonymous: true, identities: [] })).toEqual({
      id: 'u1',
      isAnonymous: true,
      providers: [],
    });
  });

  it('keeps only known providers, without duplicates, and no personal data', () => {
    // A real Supabase user carries personal fields we must drop.
    const supabaseUser = {
      id: 'u1',
      is_anonymous: false,
      email: 'a@b.fr',
      identities: [
        { provider: 'apple' },
        { provider: 'email' },
        { provider: 'apple' },
        { provider: 'github' },
      ],
    };
    const user = toAuthUser(supabaseUser);
    expect(user).toEqual({ id: 'u1', isAnonymous: false, providers: ['apple', 'email'] });
  });

  it('round-trips a profile row', () => {
    const profile = {
      userId: 'u1',
      isAnonymous: false,
      providers: ['google' as const],
      createdAt: '2026-11-30T10:00:00.000Z',
      linkedAt: '2026-11-30T11:00:00.000Z',
    };
    expect(fromRow(toRow(profile))).toEqual(profile);
  });
});

import { describe, expect, it } from 'vitest';
import { createEventBus, type AppEvent } from '../../core/events.ts';
import { CodedError } from '../../core/errors.ts';
import { createMemoryTracer } from '../tracer/index.ts';
import { createFakeAuth, createMemoryProfiles } from './testing.ts';
import { deleteAccount, ensureProfile, syncLinkedAccount } from './service.ts';

function setup() {
  const auth = createFakeAuth();
  const profiles = createMemoryProfiles();
  const { tracer, records } = createMemoryTracer();
  const bus = createEventBus();
  const events: AppEvent[] = [];
  bus.subscribe('identity.linked', (e) => void events.push(e));
  bus.subscribe('identity.deleted', (e) => void events.push(e));
  let t = Date.parse('2026-11-30T10:00:00Z');
  const ctx = { auth, profiles, tracer, bus, now: () => new Date((t += 1000)) };
  return { ctx, auth, profiles, records, events };
}

describe('ensureProfile', () => {
  it('creates an anonymous profile on first launch', async () => {
    const { ctx, auth } = setup();
    const user = auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });

    const profile = await ensureProfile(ctx, user);

    expect(profile).toEqual({
      userId: 'u1',
      isAnonymous: true,
      providers: [],
      createdAt: '2026-11-30T10:00:01.000Z',
      linkedAt: null,
    });
  });

  it('is idempotent', async () => {
    const { ctx, auth } = setup();
    const user = auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const first = await ensureProfile(ctx, user);
    expect(await ensureProfile(ctx, user)).toEqual(first);
  });
});

describe('syncLinkedAccount', () => {
  it.each(['apple', 'google', 'email'] as const)(
    'attaches %s to the same profile, without loss',
    async (provider) => {
      const { ctx, auth, records, events } = setup();
      const anon = auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
      const before = await ensureProfile(ctx, anon);

      // The app linked the identity with Supabase Auth: same user id, no longer anonymous.
      const linked = auth.link('u1', provider);
      const after = await syncLinkedAccount(ctx, linked);

      expect(after.userId).toBe(before.userId);
      expect(after.createdAt).toBe(before.createdAt);
      expect(after).toMatchObject({ isAnonymous: false, providers: [provider] });
      expect(after.linkedAt).not.toBeNull();
      expect(events).toEqual([{ type: 'identity.linked', userId: 'u1', provider }]);
      expect(records).toContainEqual(
        expect.objectContaining({ kind: 'track', event: 'signup', attrs: { provider } }),
      );
    },
  );

  it('works even if the profile was never created', async () => {
    const { ctx, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    expect(await syncLinkedAccount(ctx, auth.link('u1', 'apple'))).toMatchObject({
      userId: 'u1',
      isAnonymous: false,
    });
  });

  it('refuses a user that is still anonymous', async () => {
    const { ctx, auth } = setup();
    const anon = auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    await expect(syncLinkedAccount(ctx, anon)).rejects.toMatchObject({
      code: 'back.identity.not_linked',
    });
  });

  it('is idempotent: a second sync neither re-publishes nor changes linkedAt', async () => {
    const { ctx, auth, events } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const user = auth.link('u1', 'apple');
    const first = await syncLinkedAccount(ctx, user);
    expect(await syncLinkedAccount(ctx, user)).toEqual(first);
    expect(events).toHaveLength(1);
  });
});

describe('deleteAccount', () => {
  it('deletes the auth user and the profile, and tells other modules', async () => {
    const { ctx, auth, profiles, records, events } = setup();
    const user = auth.addUser({ id: 'u1', isAnonymous: false, providers: ['apple'] });
    await ensureProfile(ctx, user);

    await deleteAccount(ctx, 'u1');

    expect(await auth.getUser('token-u1')).toBeNull();
    expect(await profiles.get('u1')).toBeNull();
    expect(events).toEqual([{ type: 'identity.deleted', userId: 'u1' }]);
    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'track', event: 'account_deleted' }),
    );
  });

  it('surfaces an auth failure and keeps the profile', async () => {
    const { ctx, auth, profiles } = setup();
    const user = auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    await ensureProfile(ctx, user);
    auth.failNextDelete();

    await expect(deleteAccount(ctx, 'u1')).rejects.toThrow();
    expect(await profiles.get('u1')).not.toBeNull();
  });
});

it('CodedError carries a catalog code', () => {
  expect(new CodedError('back.identity.not_linked', 'x').code).toBe('back.identity.not_linked');
});

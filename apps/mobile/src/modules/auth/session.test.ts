import type { AppError } from '@sagax/shared';
import { describe, expect, it } from 'vitest';
import { errors } from '../errors/index.ts';
import { createMemoryTracer } from '../tracer/index.ts';
import { createAuth, type AuthClient, type AuthSession } from './session.ts';

function fakeClient(existing: AuthSession | null = null) {
  let session = existing;
  let signIns = 0;
  let failNext = false;
  const client: AuthClient = {
    getSession: async () => session,
    signOut: async () => {
      session = null;
    },
    signInAnonymously: async () => {
      signIns++;
      await Promise.resolve();
      if (failNext) {
        failNext = false;
        throw new Error('auth down');
      }
      session = { accessToken: `jwt-${signIns}`, userId: 'u1', isAnonymous: true };
      return session;
    },
  };
  return { client, signIns: () => signIns, failNext: () => (failNext = true) };
}

describe('auth: anonymous session at first launch', () => {
  it('signs in anonymously once when there is no session, and tracks it', async () => {
    const fake = fakeClient();
    const { tracer, records } = createMemoryTracer();
    const auth = createAuth(fake.client, tracer);

    const [a, b] = await Promise.all([auth.ready(), auth.ready()]);
    expect(a).toEqual({ accessToken: 'jwt-1', userId: 'u1', isAnonymous: true });
    expect(b).toEqual(a);
    expect(fake.signIns()).toBe(1);
    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'track', event: 'anonymous_signin' }),
    );
    expect(JSON.stringify(records)).not.toContain('jwt-1');
  });

  it('reuses the stored session on later launches', async () => {
    const fake = fakeClient({ accessToken: 'jwt-old', userId: 'u1', isAnonymous: false });
    const auth = createAuth(fake.client, createMemoryTracer().tracer);
    expect(await auth.ready()).toMatchObject({ accessToken: 'jwt-old', isAnonymous: false });
    expect(fake.signIns()).toBe(0);
  });

  it('getToken gives the current access token to the api, null before sign-in', async () => {
    const fake = fakeClient();
    const auth = createAuth(fake.client, createMemoryTracer().tracer);
    expect(await auth.getToken()).toBeNull();
    await auth.ready();
    expect(await auth.getToken()).toBe('jwt-1');
  });

  it('a failed sign-in goes to the error funnel, and the next ready() tries again', async () => {
    const fake = fakeClient();
    fake.failNext();
    const captured: AppError[] = [];
    errors.configure({ dev: true, log: (e) => captured.push(e) });
    const auth = createAuth(fake.client, createMemoryTracer().tracer);
    await expect(auth.ready()).rejects.toThrow('auth down');
    expect(captured).toContainEqual(
      expect.objectContaining({ source: 'front', code: 'front.auth.sign_in_failed' }),
    );
    expect(await auth.ready()).toMatchObject({ accessToken: 'jwt-2' });
  });
});

describe('auth: reset the app (dev)', () => {
  it('signs out, then ready() creates a new anonymous player', async () => {
    const fake = fakeClient({ accessToken: 'old', userId: 'u0', isAnonymous: true });
    const auth = createAuth(fake.client, createMemoryTracer().tracer);
    expect((await auth.ready()).accessToken).toBe('old');
    await auth.reset();
    expect(await auth.getToken()).toBeNull();
    expect((await auth.ready()).accessToken).toBe('jwt-1');
    expect(fake.signIns()).toBe(1);
  });
});

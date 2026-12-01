import type { Tracer } from '../tracer/index.ts';
import { errors } from '../errors/index.ts';

export type AuthSession = { accessToken: string; userId: string; isAnonymous: boolean };

/** What the app needs from Supabase Auth (real client, or a fake without network). */
export interface AuthClient {
  /** Current session, refreshed by the client if needed; null if never signed in. */
  getSession(): Promise<AuthSession | null>;
  signInAnonymously(): Promise<AuthSession>;
  /** Forgets the session stored on the phone (the player on the back is left as is). */
  signOut(): Promise<void>;
}

export type Auth = {
  /** First launch: creates the anonymous profile. Later launches: the stored session. */
  ready(): Promise<AuthSession>;
  /** For the api client: the current access token, null before sign-in. */
  getToken(): Promise<string | null>;
  /** Dev « Réinitialiser l'app »: forget the local player; the next ready() starts a new one. */
  reset(): Promise<void>;
};

export function createAuth(client: AuthClient, tracer: Tracer): Auth {
  let pending: Promise<AuthSession> | null = null;

  async function start(): Promise<AuthSession> {
    const existing = await client.getSession();
    if (existing) return existing;
    return tracer.span('auth anonymous sign-in', {}, async () => {
      const session = await client.signInAnonymously();
      tracer.track('anonymous_signin');
      return session;
    });
  }

  return {
    ready() {
      // Concurrent callers share one sign-in; a failure lets the next call retry.
      pending ??= start().catch((err: unknown) => {
        pending = null;
        errors.capture(err, { code: 'front.auth.sign_in_failed' });
        throw err;
      });
      return pending;
    },
    async getToken() {
      return (await client.getSession())?.accessToken ?? null;
    },
    async reset() {
      pending = null;
      await client.signOut();
      tracer.track('app_reset');
    },
  };
}

/** No network: for EXPO_PUBLIC_API_MODE=fake and tests. */
export function createFakeAuthClient(): AuthClient {
  let session: AuthSession | null = null;
  return {
    getSession: async () => session,
    signInAnonymously: async () =>
      (session = { accessToken: 'fake-token', userId: 'fake-user', isAnonymous: true }),
    signOut: async () => {
      session = null;
    },
  };
}

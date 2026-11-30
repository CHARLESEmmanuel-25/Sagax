import type { Profile, Provider } from '@sagax/shared';
import type { EventBus } from '../../core/events.ts';
import type { Tracer } from '../tracer/index.ts';

export const PROVIDERS: readonly Provider[] = ['apple', 'google', 'email'];

/** The Supabase Auth user, reduced to what we need. No e-mail, no name. */
export type AuthUser = { id: string; isAnonymous: boolean; providers: Provider[] };

export interface AuthGateway {
  /** null when the token is invalid or the user no longer exists. */
  getUser(token: string): Promise<AuthUser | null>;
  /** Deletes the auth user; module tables follow by ON DELETE CASCADE. */
  deleteUser(userId: string): Promise<void>;
}

export interface ProfileStore {
  get(userId: string): Promise<Profile | null>;
  save(profile: Profile): Promise<void>;
  delete(userId: string): Promise<void>;
}

export type IdentityDeps = { auth: AuthGateway; profiles: ProfileStore };

export type IdentityContext = IdentityDeps & { tracer: Tracer; bus: EventBus; now: () => Date };

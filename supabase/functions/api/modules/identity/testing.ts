// Test doubles for the identity ports. Not exported from index.ts.
import type { Profile, Provider } from '@sagax/shared';
import type { AuthGateway, AuthUser, ProfileStore } from './types.ts';

export function createFakeAuth() {
  const users = new Map<string, AuthUser>();
  let failDelete = false;
  const auth: AuthGateway & {
    addUser(user: AuthUser): AuthUser;
    link(userId: string, provider: Provider): AuthUser;
    failNextDelete(): void;
  } = {
    async getUser(token) {
      return users.get(token.replace(/^token-/, '')) ?? null;
    },
    async deleteUser(userId) {
      if (failDelete) {
        failDelete = false;
        throw new Error('auth unavailable');
      }
      users.delete(userId);
    },
    addUser(user) {
      users.set(user.id, user);
      return user;
    },
    link(userId, provider) {
      const user = users.get(userId);
      if (!user) throw new Error(`no user ${userId}`);
      const linked = { ...user, isAnonymous: false, providers: [...user.providers, provider] };
      users.set(userId, linked);
      return linked;
    },
    failNextDelete() {
      failDelete = true;
    },
  };
  return auth;
}

export function createMemoryProfiles(): ProfileStore {
  const rows = new Map<string, Profile>();
  return {
    get: async (userId) => rows.get(userId) ?? null,
    save: async (profile) => void rows.set(profile.userId, profile),
    delete: async (userId) => void rows.delete(userId),
  };
}

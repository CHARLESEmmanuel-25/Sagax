import type { Profile, Provider } from '@sagax/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PROVIDERS, type AuthUser, type IdentityDeps } from './types.ts';

type UserLike = { id: string; is_anonymous?: boolean; identities?: { provider: string }[] };

export function toAuthUser(user: UserLike): AuthUser {
  const providers = (user.identities ?? [])
    .map((i) => i.provider)
    .filter((p): p is Provider => (PROVIDERS as readonly string[]).includes(p));
  return {
    id: user.id,
    isAnonymous: user.is_anonymous ?? false,
    providers: [...new Set(providers)],
  };
}

type Row = {
  user_id: string;
  is_anonymous: boolean;
  providers: Provider[];
  created_at: string;
  linked_at: string | null;
};

export const toRow = (p: Profile): Row => ({
  user_id: p.userId,
  is_anonymous: p.isAnonymous,
  providers: p.providers,
  created_at: p.createdAt,
  linked_at: p.linkedAt,
});

const iso = (value: string) => new Date(value).toISOString();

export const fromRow = (r: Row): Profile => ({
  userId: r.user_id,
  isAnonymous: r.is_anonymous,
  providers: r.providers,
  createdAt: iso(r.created_at),
  linkedAt: r.linked_at === null ? null : iso(r.linked_at),
});

const TABLE = 'identity_profiles';

/** Service-role client: the function is the only writer (RLS denies direct client access). */
export function createSupabaseIdentity(client: SupabaseClient): IdentityDeps {
  return {
    auth: {
      async getUser(token) {
        const { data, error } = await client.auth.getUser(token);
        return error || !data.user ? null : toAuthUser(data.user);
      },
      async deleteUser(userId) {
        const { error } = await client.auth.admin.deleteUser(userId);
        if (error) throw error;
      },
    },
    profiles: {
      async get(userId) {
        const { data, error } = await client
          .from(TABLE)
          .select('*')
          .eq('user_id', userId)
          .maybeSingle<Row>();
        if (error) throw error;
        return data ? fromRow(data) : null;
      },
      async save(profile) {
        const { error } = await client.from(TABLE).upsert(toRow(profile));
        if (error) throw error;
      },
      async delete(userId) {
        const { error } = await client.from(TABLE).delete().eq('user_id', userId);
        if (error) throw error;
      },
    },
  };
}

import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { AuthClient, AuthSession } from './session.ts';

export type SessionStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

const toSession = (s: Session): AuthSession => ({
  accessToken: s.access_token,
  userId: s.user.id,
  isAnonymous: s.user.is_anonymous ?? false,
});

/** Supabase Auth with the publishable key; the session persists in secure storage. */
export function createSupabaseAuth(url: string, publishableKey: string, storage: SessionStorage) {
  const supabase: SupabaseClient = createClient(url, publishableKey, {
    auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  const client: AuthClient = {
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session ? toSession(data.session) : null;
    },
    async signInAnonymously() {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error || !data.session) throw error ?? new Error('No session after anonymous sign-in');
      return toSession(data.session);
    },
    async signOut() {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    },
  };
  return {
    client,
    /** Refresh tokens only while the app is in the foreground (Supabase advice for React Native). */
    setForeground(active: boolean) {
      if (active) void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    },
  };
}

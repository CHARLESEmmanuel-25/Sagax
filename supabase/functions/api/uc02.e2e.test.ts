// UC02 (sign up) end to end on sagax-dev: npm run test:e2e
// An anonymous player plays, then attaches an e-mail: same user id, nothing lost.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CreateSessionResponse, EngagementView, Profile, ProgressView } from '@sagax/shared';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from './index.ts';
import { createSupabaseEngagementStore } from './modules/engagement/index.ts';
import { createSupabaseEntitlementsStore } from './modules/entitlements/index.ts';
import { createSupabaseGameStore } from './modules/game/index.ts';
import { createSupabaseIdentity } from './modules/identity/index.ts';
import { createSupabaseProgressStore } from './modules/progress/index.ts';
import { createMemoryAdapter } from './modules/tracer/index.ts';

const url = process.env.SUPABASE_URL ?? '';
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const publishable = process.env.SUPABASE_ANON_KEY ?? '';
if (!url || !secret || !publishable) throw new Error('SUPABASE_URL / keys missing in .env');

const admin: SupabaseClient = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const created: string[] = [];

afterAll(async () => {
  for (const id of created) await admin.auth.admin.deleteUser(id).catch(() => undefined);
});

const app = createApp({
  adapter: createMemoryAdapter(),
  logLevel: 'info',
  ...createSupabaseIdentity(admin),
  gameStore: createSupabaseGameStore(admin),
  engagementStore: createSupabaseEngagementStore(admin),
  entitlementsStore: createSupabaseEntitlementsStore(admin),
  progressStore: createSupabaseProgressStore(admin),
});

describe('UC02: sign up keeps everything done without an account', () => {
  it('anonymous → session → e-mail attached → same profile, same XP, progress unlocked', async () => {
    // 1. First launch: anonymous Supabase user, as the app does.
    const client = createClient(url, publishable, { auth: { persistSession: false } });
    const { data, error } = await client.auth.signInAnonymously();
    if (error || !data.session || !data.user) throw error ?? new Error('no session');
    const userId = data.user.id;
    created.push(userId);
    const headers = {
      authorization: `Bearer ${data.session.access_token}`,
      'content-type': 'application/json',
    };
    const post = (path: string, body: unknown = {}) =>
      app.request(path, { method: 'POST', headers, body: JSON.stringify(body) });
    const get = async <T>(path: string) =>
      (await (await app.request(path, { headers })).json()) as T;

    const anonymous = await get<Profile>('/api/me');
    expect(anonymous).toMatchObject({ userId, isAnonymous: true, providers: [] });

    // 2. Plays without an account.
    const session = (await (
      await post('/api/sessions', { mode: 'daily' })
    ).json()) as CreateSessionResponse;
    const answers = session.questions.map((q) => ({
      questionId: q.id,
      choiceIndex: q.answerIndex,
      timeMs: 9000,
    }));
    expect((await post(`/api/sessions/${session.sessionId}/complete`, { answers })).status).toBe(
      200,
    );
    const before = await get<EngagementView>('/api/me/engagement');
    expect(before.xp).toBeGreaterThan(0);
    expect((await app.request('/api/me/progress', { headers })).status).toBe(403);

    // 3. Attaches an e-mail. Done with the admin API (confirmed, no e-mail sent) to stand in
    //    for the confirmation link the player would click.
    const email = `uc02-${crypto.randomUUID()}@example.com`;
    const { error: linkError } = await admin.auth.admin.updateUserById(userId, {
      email,
      email_confirm: true,
    });
    if (linkError) throw linkError;

    // 4. The app tells the back: same user id, no longer anonymous.
    const linked = await post('/api/me/link');
    expect(linked.status).toBe(200);
    const profile = (await linked.json()) as Profile;
    expect(profile).toMatchObject({ userId, isAnonymous: false });
    expect(profile.createdAt).toBe(anonymous.createdAt);
    expect(profile.linkedAt).not.toBeNull();

    // 5. Nothing lost, and registered-only features open.
    const after = await get<EngagementView>('/api/me/engagement');
    expect(after.xp).toBe(before.xp);
    expect(after.medals.filter((m) => m.earned)).toEqual(before.medals.filter((m) => m.earned));
    const progress = await app.request('/api/me/progress', { headers });
    expect(progress.status).toBe(200);
    const view = (await progress.json()) as ProgressView;
    expect(view.xp).toBe(before.xp);
    expect(view.history.at(-1)?.sessions).toBe(1);
  });
});

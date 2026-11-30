// Runs against the sagax-dev Supabase project (.env). npm run test:integration
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  CreateSessionResponse,
  EngagementView,
  Entitlements,
  Profile,
  SessionSummary,
} from '@sagax/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

/** A real anonymous Supabase user, like the app creates on first launch. */
async function anonymousUser() {
  const client = createClient(url, publishable, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.session || !data.user) throw error ?? new Error('no session');
  created.push(data.user.id);
  return { id: data.user.id, token: data.session.access_token };
}

const rowCount = async (table: string, userId: string) => {
  const { count, error } = await admin
    .from(table)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw error;
  return count ?? 0;
};

const TABLES = [
  'identity_profiles',
  'game_players',
  'game_sessions',
  'engagement_states',
  'engagement_rewards',
  'entitlements_usage',
  'progress_days',
  'progress_profiles',
];

afterAll(async () => {
  for (const id of created) await admin.auth.admin.deleteUser(id).catch(() => undefined);
});

describe('Supabase adapters', () => {
  let user: { id: string; token: string };
  beforeAll(async () => {
    user = await anonymousUser();
  });

  it('identity: reads the anonymous user from its token, profile round-trip', async () => {
    const { auth, profiles } = createSupabaseIdentity(admin);
    expect(await auth.getUser(user.token)).toEqual({
      id: user.id,
      isAnonymous: true,
      providers: [],
    });
    expect(await auth.getUser('not-a-token')).toBeNull();

    const profile: Profile = {
      userId: user.id,
      isAnonymous: true,
      providers: [],
      createdAt: '2026-11-30T10:00:00.000Z',
      linkedAt: null,
    };
    await profiles.save(profile);
    expect(await profiles.get(user.id)).toEqual(profile);
    await profiles.save({
      ...profile,
      isAnonymous: false,
      providers: ['apple'],
      linkedAt: '2026-11-30T11:00:00.000Z',
    });
    expect(await profiles.get(user.id)).toMatchObject({ isAnonymous: false, providers: ['apple'] });
  });

  it('game: player and session round-trip (jsonb, explanations_read)', async () => {
    const store = createSupabaseGameStore(admin);
    const player = {
      difficulty: { difficulty: 2 as const, streak: 1 },
      stats: {
        sequence: { answered: 3, correct: 2 },
        verbal: { answered: 0, correct: 0 },
        numeric: { answered: 1, correct: 1 },
        deduction: { answered: 0, correct: 0 },
      },
    };
    await store.savePlayer(user.id, player);
    expect(await store.getPlayer(user.id)).toEqual(player);

    const session = {
      id: crypto.randomUUID(),
      userId: user.id,
      mode: 'training' as const,
      questions: [
        {
          id: 'q1',
          category: 'verbal' as const,
          difficulty: 1 as const,
          prompt: 'p',
          choices: ['a', 'b', 'c', 'd'],
          answerIndex: 2,
          explanation: 'e c',
        },
      ],
      createdAt: '2026-11-30T10:00:00.000Z',
      completedAt: null,
      explanationsRead: [],
    };
    await store.saveSession(session);
    expect(await store.getSession(session.id)).toMatchObject({
      ...session,
      createdAt: expect.any(String),
    });
    await store.saveSession({
      ...session,
      completedAt: '2026-11-30T10:05:00.000Z',
      explanationsRead: ['q1'],
    });
    const saved = await store.getSession(session.id);
    expect(saved?.explanationsRead).toEqual(['q1']);
    expect(Date.parse(saved?.completedAt ?? '')).toBe(Date.parse('2026-11-30T10:05:00.000Z'));
    expect(await store.getSession(crypto.randomUUID())).toBeNull();
  });

  it('engagement: state and reward round-trip, reward private to its owner', async () => {
    const store = createSupabaseEngagementStore(admin);
    const sessionId = crypto.randomUUID();
    await store.saveState(user.id, { xp: 42 } as never);
    expect(await store.getState(user.id)).toEqual({ xp: 42 });
    await store.saveReward(user.id, sessionId, { xp: { total: 60 } } as never);
    expect(await store.getReward(user.id, sessionId)).toEqual({ xp: { total: 60 } });
    expect(await store.getReward(crypto.randomUUID(), sessionId)).toBeNull();
  });

  it('entitlements: premium (out-of-order safe) and weekly usage', async () => {
    const store = createSupabaseEntitlementsStore(admin);
    expect(await store.getPremium(user.id)).toBeNull();
    expect(
      await store.setPremium(user.id, {
        premiumUntil: '2027-01-01T00:00:00.000Z',
        isTrial: true,
        eventAt: '2026-12-02T00:00:00.000Z',
      }),
    ).toBe(true);
    expect(
      await store.setPremium(user.id, {
        premiumUntil: '2026-12-01T00:00:00.000Z',
        isTrial: false,
        eventAt: '2026-12-01T00:00:00.000Z',
      }),
    ).toBe(false);
    const premium = await store.getPremium(user.id);
    expect(premium?.isTrial).toBe(true);
    expect(Date.parse(premium?.premiumUntil ?? '')).toBe(Date.parse('2027-01-01T00:00:00.000Z'));

    expect(await store.getFullTestsUsed(user.id, '2026-W49')).toBe(0);
    await store.incrementFullTests(user.id, '2026-W49');
    await store.incrementFullTests(user.id, '2026-W49');
    expect(await store.getFullTestsUsed(user.id, '2026-W49')).toBe(2);
    expect(await store.getFullTestsUsed(user.id, '2026-W50')).toBe(0);
  });

  it('progress: test date and days by range', async () => {
    const store = createSupabaseProgressStore(admin);
    await store.setTest(user.id, { date: '2027-03-15', type: 'company' });
    expect(await store.getTest(user.id)).toEqual({ date: '2027-03-15', type: 'company' });
    await store.setTest(user.id, { date: null, type: 'company' });
    expect(await store.getTest(user.id)).toEqual({ date: null, type: 'company' });

    const day = (d: string) => ({
      day: d,
      sessions: 1,
      answered: 2,
      correct: 1,
      categories: {},
      modes: { daily: 1 },
    });
    await store.saveDay(user.id, day('2026-11-01'));
    await store.saveDay(user.id, day('2026-11-20'));
    await store.saveDay(user.id, { ...day('2026-11-20'), sessions: 2 });
    const days = await store.getDays(user.id, '2026-11-10', '2026-11-30');
    expect(days).toEqual([{ ...day('2026-11-20'), sessions: 2 }]);
  });

  it('account deletion cascades to every module table', async () => {
    const victim = await anonymousUser();
    const app = realApp();
    const auth = { authorization: `Bearer ${victim.token}`, 'content-type': 'application/json' };
    await app.request('/api/me', { headers: auth });
    const { sessionId, questions } = (await (
      await app.request('/api/sessions', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ mode: 'daily' }),
      })
    ).json()) as CreateSessionResponse;
    await app.request(`/api/sessions/${sessionId}/complete`, {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({
        answers: questions.map((q) => ({
          questionId: q.id,
          choiceIndex: q.answerIndex,
          timeMs: 5000,
        })),
      }),
    });
    await createSupabaseEntitlementsStore(admin).incrementFullTests(victim.id, '2026-W49');
    await createSupabaseProgressStore(admin).setTest(victim.id, {
      date: '2027-01-01',
      type: 'none',
    });
    for (const t of TABLES) expect(await rowCount(t, victim.id), t).toBeGreaterThan(0);

    expect((await app.request('/api/me', { method: 'DELETE', headers: auth })).status).toBe(204);

    for (const t of TABLES) expect(await rowCount(t, victim.id), t).toBe(0);
    const { data } = await admin.auth.admin.getUserById(victim.id);
    expect(data.user).toBeNull();
  });
});

function realApp() {
  return createApp({
    adapter: createMemoryAdapter(),
    logLevel: 'info',
    ...createSupabaseIdentity(admin),
    gameStore: createSupabaseGameStore(admin),
    engagementStore: createSupabaseEngagementStore(admin),
    entitlementsStore: createSupabaseEntitlementsStore(admin),
    progressStore: createSupabaseProgressStore(admin),
  });
}

describe('UC03 end to end on the real database', () => {
  it('anonymous profile → placement → daily session → summary → progress views', async () => {
    const user = await anonymousUser();
    const app = realApp();
    const headers = { authorization: `Bearer ${user.token}`, 'content-type': 'application/json' };
    const post = (path: string, body: unknown) =>
      app.request(path, { method: 'POST', headers, body: JSON.stringify(body) });
    const all = (s: CreateSessionResponse) =>
      s.questions.map((q) => ({ questionId: q.id, choiceIndex: q.answerIndex, timeMs: 9000 }));

    const me = (await (await app.request('/api/me', { headers })).json()) as Profile;
    expect(me).toMatchObject({ userId: user.id, isAnonymous: true });

    const placement = (await (
      await post('/api/sessions', { mode: 'placement' })
    ).json()) as CreateSessionResponse;
    expect(placement.questions).toHaveLength(6);
    const placed = (await (
      await post(`/api/sessions/${placement.sessionId}/complete`, { answers: all(placement) })
    ).json()) as SessionSummary;
    expect(placed.reward.newMedals.map((m) => m.id)).toContain('first_step');

    const daily = (await (
      await post('/api/sessions', { mode: 'daily' })
    ).json()) as CreateSessionResponse;
    expect(daily.questions.every((q) => q.difficulty === 3)).toBe(true);
    const done = await post(`/api/sessions/${daily.sessionId}/complete`, { answers: all(daily) });
    expect(done.status).toBe(200);
    const summary = (await done.json()) as SessionSummary;
    expect(summary.score).toEqual({ correct: 10, total: 10, percent: 100 });
    expect(summary.reward.dailyGoal.correct).toBe(16);

    expect(
      (await post(`/api/sessions/${daily.sessionId}/complete`, { answers: all(daily) })).status,
    ).toBe(409);

    const view = (await (
      await app.request('/api/me/engagement', { headers })
    ).json()) as EngagementView;
    expect(view.xp).toBe(placed.reward.xp.total + summary.reward.xp.total);
    expect(view.streak.days).toBe(1);

    const rights = (await (
      await app.request('/api/me/entitlements', { headers })
    ).json()) as Entitlements;
    expect(rights).toMatchObject({ premium: false, fullTestsLeft: 1 });

    expect((await app.request('/api/me/progress', { headers })).status).toBe(403);
  });
});

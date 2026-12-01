import { describe, expect, it } from 'vitest';
import { createApp } from './index.ts';
import type {
  CreateSessionResponse,
  EngagementView,
  Entitlements,
  SessionSummary,
} from '@sagax/shared';
import { createMemoryEngagementStore } from './modules/engagement/testing.ts';
import { createMemoryEntitlementsStore } from './modules/entitlements/testing.ts';
import { createMemoryGameStore } from './modules/game/testing.ts';
import { createFakeAuth, createMemoryProfiles } from './modules/identity/testing.ts';
import { createMemoryProgressStore } from './modules/progress/testing.ts';
import { seededRng } from './modules/questions/index.ts';
import { createMemoryAdapter } from './modules/tracer/index.ts';

function setup() {
  const adapter = createMemoryAdapter();
  const auth = createFakeAuth();
  const profiles = createMemoryProfiles();
  const app = createApp({
    adapter,
    logLevel: 'debug',
    auth,
    profiles,
    gameStore: createMemoryGameStore(),
    engagementStore: createMemoryEngagementStore(),
    entitlementsStore: createMemoryEntitlementsStore(),
    progressStore: createMemoryProgressStore(),
    rng: seededRng(5),
    revenueCatWebhookAuth: 'Bearer rc-secret',
  });
  return { app, auth, profiles, records: adapter.records };
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

describe('GET /api/health', () => {
  it('answers ok without auth', async () => {
    const res = await setup().app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('echoes the x-request-id and uses it in every trace', async () => {
    const { app, records } = setup();
    const res = await app.request('/api/health', { headers: { 'x-request-id': 'abc-123' } });
    expect(res.headers.get('x-request-id')).toBe('abc-123');
    expect(records.length).toBeGreaterThan(0);
    expect(records.every((r) => r.requestId === 'abc-123')).toBe(true);
    expect(records).toContainEqual(
      expect.objectContaining({
        kind: 'span',
        name: 'GET /api/health',
        ok: true,
        attrs: { status: 200 },
      }),
    );
  });

  it('generates a request id when missing or malformed', async () => {
    const { app } = setup();
    for (const headers of [{}, { 'x-request-id': 'bad id {"inject":1}' }]) {
      const id = (await app.request('/api/health', { headers })).headers.get('x-request-id');
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});

describe('errors', () => {
  it('returns a JSON 404 for unknown routes, traced', async () => {
    const { app, records } = setup();
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      code: 'back.core.route_not_found',
      message: 'Route not found',
      requestId: res.headers.get('x-request-id'),
    });
    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'span', attrs: { status: 404 } }),
    );
  });
});

describe('/api/me', () => {
  it('requires a valid token', async () => {
    const { app } = setup();
    expect((await app.request('/api/me')).status).toBe(401);
    expect((await app.request('/api/me', { headers: bearer('unknown') })).status).toBe(401);
  });

  it('first launch: anonymous profile, then Apple linked on the same profile, then deletion', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });

    const me = await app.request('/api/me', { headers: bearer('token-u1') });
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ userId: 'u1', isAnonymous: true, providers: [] });

    auth.link('u1', 'apple');
    const linked = await app.request('/api/me/link', {
      method: 'POST',
      headers: bearer('token-u1'),
    });
    expect(linked.status).toBe(200);
    expect(await linked.json()).toMatchObject({
      userId: 'u1',
      isAnonymous: false,
      providers: ['apple'],
    });

    const del = await app.request('/api/me', { method: 'DELETE', headers: bearer('token-u1') });
    expect(del.status).toBe(204);
    expect((await app.request('/api/me', { headers: bearer('token-u1') })).status).toBe(401);
  });

  it('link while still anonymous is a 409', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const res = await app.request('/api/me/link', { method: 'POST', headers: bearer('token-u1') });
    expect(res.status).toBe(409);
  });

  it('never logs the token', async () => {
    const { app, auth, records } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    await app.request('/api/me', { headers: bearer('token-u1') });
    expect(JSON.stringify(records)).not.toContain('token-u1');
  });
});

describe('sessions (UC03: daily session)', () => {
  const json = (body: unknown) => ({
    method: 'POST',
    headers: { ...bearer('token-u1'), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  it('start → answer → summary with score, XP, streak, goal and medals', async () => {
    const { app, auth, records } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });

    const started = await app.request('/api/sessions', json({ mode: 'daily' }));
    expect(started.status).toBe(201);
    const { sessionId, questions } = (await started.json()) as CreateSessionResponse;
    expect(questions).toHaveLength(10);

    const answers = questions.map((q) => ({
      questionId: q.id,
      choiceIndex: q.answerIndex,
      timeMs: 9000,
    }));
    const done = await app.request(`/api/sessions/${sessionId}/complete`, json({ answers }));
    expect(done.status).toBe(200);
    const summary = (await done.json()) as SessionSummary;

    expect(summary.score).toEqual({ correct: 10, total: 10, percent: 100 });
    // 10 right at level 1, combo: 2×10 + 2×15 + 5×20 + 1×30 = 180, + 50 perfect
    expect(summary.reward.xp).toEqual({
      answers: 180,
      bonuses: { perfect: 50, record: 0, dailyGoal: 0 },
      total: 230,
    });
    expect(summary.reward.level).toMatchObject({ level: 2, leveledUp: true, xp: 230 });
    expect(summary.reward.streak.days).toBe(1);
    expect(summary.reward.dailyGoal).toMatchObject({ correct: 10, target: 20 });
    expect(summary.reward.newMedals.map((m) => m.id)).toEqual(
      expect.arrayContaining(['first_step', 'combo_5', 'combo_10']),
    );
    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'span', name: 'event:session.completed', ok: true }),
    );
  });

  it('validates bodies (400) and requires auth (401)', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    expect((await app.request('/api/sessions', json({ mode: 'survival' }))).status).toBe(400);
    expect(
      (await app.request('/api/sessions', { ...json({ mode: 'daily' }), headers: {} })).status,
    ).toBe(401);
    const bad = await app.request(
      '/api/sessions/x/complete',
      json({ answers: [{ questionId: 'q', choiceIndex: 7, timeMs: 1 }] }),
    );
    expect(bad.status).toBe(400);
  });

  it("another player's session is a 404", async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    auth.addUser({ id: 'u2', isAnonymous: true, providers: [] });
    const { sessionId } = (await (
      await app.request('/api/sessions', json({ mode: 'sprint' }))
    ).json()) as CreateSessionResponse;
    const res = await app.request(`/api/sessions/${sessionId}/complete`, {
      ...json({ answers: [] }),
      headers: { ...bearer('token-u2'), 'content-type': 'application/json' },
    });
    expect(res.status).toBe(404);
  });
});

describe('step 6 routes', () => {
  const post = (path: string, body: unknown, token = 'token-u1') => ({
    method: 'POST',
    headers: { ...bearer(token), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  it('UC01: placement → first XP, "Premier pas", starting level', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const { sessionId, questions } = (await (
      await app.request('/api/sessions', post('/api/sessions', { mode: 'placement' }))
    ).json()) as CreateSessionResponse;
    expect(questions).toHaveLength(6);

    const answers = questions.map((q) => ({
      questionId: q.id,
      choiceIndex: q.answerIndex,
      timeMs: 20_000,
    }));
    const summary = (await (
      await app.request(`/api/sessions/${sessionId}/complete`, post('', { answers }))
    ).json()) as SessionSummary;
    expect(summary.reward.xp.total).toBeGreaterThan(0);
    expect(summary.reward.newMedals.map((m) => m.id)).toContain('first_step');

    const daily = (await (
      await app.request('/api/sessions', post('', { mode: 'daily' }))
    ).json()) as CreateSessionResponse;
    expect(daily.questions[0]?.difficulty).toBe(3);
  });

  it('GET /me/engagement: home screen state', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const res = await app.request('/api/me/engagement?timezone=Europe/Paris', {
      headers: bearer('token-u1'),
    });
    expect(res.status).toBe(200);
    const view = (await res.json()) as EngagementView;
    expect(view).toMatchObject({ xp: 0, level: { level: 1 }, dailyGoal: { target: 20 } });
    expect(view.medals).toHaveLength(14);
  });

  it('explanations: 403 without an account, +2 XP once with one', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const { sessionId, questions } = (await (
      await app.request('/api/sessions', post('', { mode: 'daily' }))
    ).json()) as CreateSessionResponse;
    const path = `/api/sessions/${sessionId}/explanations/${questions[0]!.id}/read`;

    expect((await app.request(path, post('', {}))).status).toBe(403);

    auth.link('u1', 'apple');
    expect(await (await app.request(path, post('', {}))).json()).toEqual({ awarded: true, xp: 2 });
    expect(await (await app.request(path, post('', {}))).json()).toEqual({ awarded: false, xp: 0 });
    const view = (await (
      await app.request('/api/me/engagement', { headers: bearer('token-u1') })
    ).json()) as EngagementView;
    expect(view.xp).toBe(2);
  });

  it('full test: 1 per week for free, then 403 quota_exceeded', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    const left = async () =>
      (
        (await (
          await app.request('/api/me/entitlements', { headers: bearer('token-u1') })
        ).json()) as Entitlements
      ).fullTestsLeft;

    expect(await left()).toBe(1);
    expect((await app.request('/api/sessions', post('', { mode: 'full_test' }))).status).toBe(201);
    expect(await left()).toBe(0);
    const refused = await app.request('/api/sessions', post('', { mode: 'full_test' }));
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: 'back.entitlements.quota_exceeded' });
  });

  it('training: category required (400), then 10 questions of that category', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    expect((await app.request('/api/sessions', post('', { mode: 'training' }))).status).toBe(400);
    const res = await app.request(
      '/api/sessions',
      post('', { mode: 'training', category: 'numeric' }),
    );
    const { questions } = (await res.json()) as CreateSessionResponse;
    expect(questions.every((q) => q.category === 'numeric')).toBe(true);
  });
});

describe('progress routes (step 7)', () => {
  const put = (body: unknown) => ({
    method: 'PUT',
    headers: { ...bearer('token-u1'), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const get = (path: string) => [path, { headers: bearer('token-u1') }] as const;

  it('anonymous: readiness open, progress and stats 403 logged as info (not error)', async () => {
    const { app, auth, records } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });

    expect((await app.request('/api/me/test-date', put({ date: '2099-01-01' }))).status).toBe(200);
    const readiness = await app.request(...get('/api/me/readiness'));
    expect(readiness.status).toBe(200);
    expect(await readiness.json()).toMatchObject({ testDate: '2099-01-01', score: 0 });

    const refused = await app.request(...get('/api/me/progress'));
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ code: 'back.identity.account_required' });
    expect((await app.request(...get('/api/me/stats'))).status).toBe(403);

    expect(records).toContainEqual(
      expect.objectContaining({
        kind: 'error',
        level: 'info',
        errorName: 'back.identity.account_required',
        attrs: expect.objectContaining({ source: 'back', module: 'identity' }),
      }),
    );
    expect(records.some((r) => r.kind === 'error' && r.level === 'error')).toBe(false);
  });

  it('registered, not Premium: progress yes, stats and plan premium_required', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: false, providers: ['apple'] });
    expect((await app.request(...get('/api/me/progress'))).status).toBe(200);
    const stats = await app.request(...get('/api/me/stats'));
    expect(stats.status).toBe(403);
    expect(await stats.json()).toMatchObject({ code: 'back.entitlements.premium_required' });
    expect((await app.request(...get('/api/me/plan'))).status).toBe(403);
  });

  it('test date in the past: 400', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    expect((await app.request('/api/me/test-date', put({ date: '2000-01-01' }))).status).toBe(400);
    expect((await app.request('/api/me/test-date', put({ date: 'demain' }))).status).toBe(400);
  });
});

describe('error logging', () => {
  it('a 5xx is captured as an error', async () => {
    const { app, auth, records } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    auth.getUser = async () => {
      throw new Error('auth down');
    };
    expect(
      (await app.request(...(['/api/me', { headers: bearer('token-u1') }] as const))).status,
    ).toBe(500);
    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'error', level: 'error', message: 'Error: auth down' }),
    );
  });
});

describe('POST /api/webhooks/revenuecat', () => {
  const USER = '6f1c2d3e-4b5a-4c6d-8e7f-901234567890';
  const hook = (body: unknown, auth = 'Bearer rc-secret') => ({
    method: 'POST',
    headers: { authorization: auth, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const rc = (type: string, period_type: string, expiresIso: string, atIso: string) => ({
    api_version: '1.0',
    event: {
      type,
      app_user_id: USER,
      period_type,
      expiration_at_ms: Date.parse(expiresIso),
      event_timestamp_ms: Date.parse(atIso),
    },
  });

  it('wrong secret: 401; no secret configured: 401', async () => {
    const { app } = setup();
    expect((await app.request('/api/webhooks/revenuecat', hook({}, 'Bearer nope'))).status).toBe(
      401,
    );
    expect((await app.request('/api/webhooks/revenuecat', hook({}, ''))).status).toBe(401);
  });

  it('trial → Premium for the player; expiration → back to free', async () => {
    const { app, auth } = setup();
    auth.addUser({ id: USER, isAnonymous: false, providers: ['apple'] });
    const me = async () =>
      (await (
        await app.request('/api/me/entitlements', { headers: bearer(`token-${USER}`) })
      ).json()) as Entitlements;

    const trial = await app.request(
      '/api/webhooks/revenuecat',
      hook(rc('INITIAL_PURCHASE', 'TRIAL', '2099-01-01T00:00:00Z', '2026-11-01T00:00:00Z')),
    );
    expect(trial.status).toBe(200);
    expect(await trial.json()).toEqual({ status: 'applied' });
    expect(await me()).toMatchObject({ premium: true, trial: true, fullTestsLeft: null });

    await app.request(
      '/api/webhooks/revenuecat',
      hook(rc('EXPIRATION', 'TRIAL', '2026-11-08T00:00:00Z', '2026-11-08T00:00:00Z')),
    );
    expect(await me()).toMatchObject({ premium: false, trial: false, fullTestsLeft: 1 });
  });

  it('ignored events still answer 200 (no retry from RevenueCat)', async () => {
    const { app } = setup();
    const res = await app.request(
      '/api/webhooks/revenuecat',
      hook({ api_version: '1.0', event: { type: 'TEST', app_user_id: USER } }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ignored', reason: 'test_event' });
  });

  it('malformed body: 400', async () => {
    const { app } = setup();
    expect((await app.request('/api/webhooks/revenuecat', hook({ nope: 1 }))).status).toBe(400);
  });
});

describe('every protected route requires a token (the gateway does not check JWTs)', () => {
  const PUBLIC = ['GET /api/health', 'POST /api/webhooks/revenuecat'];
  const routes = () =>
    setup()
      .app.routes.filter((r) => r.method !== 'ALL')
      .map((r) => `${r.method} ${r.path}`)
      .filter((r, i, all) => all.indexOf(r) === i);

  it('only /health and the RevenueCat webhook are public', () => {
    const all = routes();
    expect(all.length).toBeGreaterThan(10);
    expect(all.filter((r) => PUBLIC.includes(r))).toEqual(PUBLIC);
  });

  it.each(routes().filter((r) => !PUBLIC.includes(r)))(
    '%s → 401 without or with a bad token',
    async (route) => {
      const [method, path] = route.split(' ') as [string, string];
      const url = path.replace(/:\w+/g, 'x');
      const { app, auth } = setup();
      auth.addUser({ id: 'u1', isAnonymous: false, providers: ['apple'] });
      const init = (headers: Record<string, string>) => ({
        method,
        headers: { 'content-type': 'application/json', ...headers },
        ...(method === 'GET' ? {} : { body: '{}' }),
      });

      for (const headers of [
        {},
        { authorization: 'Bearer forged' },
        { authorization: 'token-u1' },
      ]) {
        const res = await app.request(url, init(headers));
        expect(res.status, JSON.stringify(headers)).toBe(401);
        expect(await res.json()).toMatchObject({ code: 'back.identity.unauthorized' });
      }
    },
  );
});

describe('error funnel (app.onError)', () => {
  it('an unknown error: clean AppError in the logs, no stack nor detail in the answer', async () => {
    const { app, auth, records } = setup();
    auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    auth.getUser = async () => {
      throw new TypeError('db timeout for jo@ex.fr at host 10.0.0.1');
    };
    const res = await app.request('/api/me', {
      headers: { ...bearer('token-u1'), 'x-request-id': 'req-9' },
    });
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({
      code: 'back.core.internal',
      message: 'Internal error',
      requestId: 'req-9',
    });
    expect(JSON.stringify(body)).not.toMatch(/stack|TypeError|timeout|10\.0\.0\.1/);
    expect(records).toContainEqual(
      expect.objectContaining({
        kind: 'error',
        level: 'error',
        requestId: 'req-9',
        errorName: 'back.core.internal',
        message: 'TypeError: db timeout for [email] at host 10.0.0.1',
        attrs: expect.objectContaining({ source: 'back', module: 'core', route: '/api/me' }),
      }),
    );
  });
});

describe('POST /api/client-errors', () => {
  const report = {
    source: 'front',
    module: 'api',
    code: 'front.api.http_error',
    message: 'Session failed to start',
    requestId: 'req-42',
    screen: 'session',
    cause: 'back.game.session_not_found',
    appVersion: '0.1.0',
  };
  const send = (body: unknown, headers: Record<string, string> = {}) =>
    [
      '/api/client-errors',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...bearer('token-u1'), ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      },
    ] as const;
  const ready = () => {
    const s = setup();
    s.auth.addUser({ id: 'u1', isAnonymous: true, providers: [] });
    return s;
  };

  it('logs a front AppError with source front, under the request id of the failed call', async () => {
    const { app, records } = ready();
    const res = await app.request(...send(report, { 'x-request-id': 'req-42' }));
    expect(res.status).toBe(204);
    expect(records).toContainEqual(
      expect.objectContaining({
        kind: 'error',
        requestId: 'req-42',
        errorName: 'front.api.http_error',
        attrs: expect.objectContaining({
          source: 'front',
          screen: 'session',
          cause: 'back.game.session_not_found',
        }),
      }),
    );
  });

  it('refuses an invalid format: unknown code, back source, extra field, too big, not JSON', async () => {
    const { app } = ready();
    for (const bad of [
      { ...report, code: 'front.api.made_up' },
      { ...report, code: 'free text' },
      { ...report, source: 'back' },
      { ...report, module: 'game' },
      { ...report, email: 'jo@ex.fr' },
      { ...report, message: 'x'.repeat(301) },
      { ...report, stack: 'y'.repeat(9_000) },
      'not json',
    ]) {
      const res = await app.request(...send(bad));
      expect(res.status, JSON.stringify(bad).slice(0, 60)).toBe(400);
      expect(await res.json()).toMatchObject({ code: 'back.core.invalid_input' });
    }
  });

  it('needs a player, and is rate limited per player', async () => {
    const { app } = ready();
    expect((await app.request('/api/client-errors', { method: 'POST', body: '{}' })).status).toBe(
      401,
    );
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) statuses.push((await app.request(...send(report))).status);
    expect(statuses.slice(0, 30).every((s) => s === 204)).toBe(true);
    expect(statuses[30]).toBe(429);
  });
});

import { describe, expect, it } from 'vitest';
import { createApp } from './index.ts';
import { createFakeAuth, createMemoryProfiles } from './modules/identity/testing.ts';
import { createMemoryAdapter } from './modules/tracer/index.ts';

function setup() {
  const adapter = createMemoryAdapter();
  const auth = createFakeAuth();
  const profiles = createMemoryProfiles();
  const app = createApp({ adapter, logLevel: 'debug', auth, profiles });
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
    expect(await res.json()).toEqual({ error: { code: 'not_found', message: 'Route not found' } });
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

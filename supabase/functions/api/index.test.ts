import { describe, expect, it } from 'vitest';
import { createApp } from './index.ts';
import { createMemoryAdapter } from './modules/tracer/index.ts';

function setup() {
  const adapter = createMemoryAdapter();
  return { app: createApp({ adapter, logLevel: 'debug' }), records: adapter.records };
}

describe('GET /api/health', () => {
  it('answers ok', async () => {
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

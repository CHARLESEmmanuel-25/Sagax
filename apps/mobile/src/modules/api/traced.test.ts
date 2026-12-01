import { describe, expect, it } from 'vitest';
import { createMemoryTracer } from '../tracer/index.ts';
import { createHttpApi } from './http.ts';

function setup(status = 200, body: unknown = { xp: 1 }) {
  const { tracer, records } = createMemoryTracer();
  const sent: Record<string, string>[] = [];
  const api = createHttpApi({
    baseUrl: 'https://x/functions/v1',
    getToken: async () => 'secret-jwt',
    timezone: () => 'UTC',
    tracer,
    fetch: async (_url, init) => {
      sent.push(Object.fromEntries(new Headers(init?.headers).entries()));
      if (status === 0) throw new TypeError('offline');
      return new Response(JSON.stringify(body), { status });
    },
  });
  return { api, sent, records };
}

describe('api calls are traced', () => {
  it('a fresh x-request-id per call, reused in its span', async () => {
    const { api, sent, records } = setup();
    await api.getEngagement();
    await api.getEngagement();
    const [a, b] = sent.map((h) => h['x-request-id']);
    expect(a).toMatch(/^[\w-]+$/);
    expect(a).not.toBe(b);
    expect(records).toContainEqual(
      expect.objectContaining({
        kind: 'span',
        name: 'api GET /me/engagement',
        ok: true,
        requestId: a,
        attrs: { status: 200 },
      }),
    );
  });

  it('span names use the route pattern, never ids', async () => {
    const { api, records } = setup(200, { awarded: true, xp: 2 });
    await api.readExplanation('session-123', 'question-456');
    expect(records).toContainEqual(
      expect.objectContaining({ name: 'api POST /sessions/:id/explanations/:questionId/read' }),
    );
    expect(JSON.stringify(records)).not.toMatch(/session-123|question-456|secret-jwt/);
  });

  it('every failure goes to onFailure (the error funnel) with its route and request id', async () => {
    const failures: { code: string; requestId: string | null; route: string }[] = [];
    const { tracer } = createMemoryTracer();
    const api = createHttpApi({
      baseUrl: 'https://x/functions/v1',
      getToken: async () => 'jwt',
      timezone: () => 'UTC',
      tracer,
      onFailure: (e, route) => failures.push({ code: e.code, requestId: e.requestId, route }),
      fetch: async () => {
        throw new TypeError('offline');
      },
    });
    await api.getEngagement().catch(() => 'expected in this test');
    expect(failures).toEqual([
      {
        code: 'front.api.network',
        requestId: expect.stringMatching(/^[\w-]+$/),
        route: 'GET /me/engagement',
      },
    ]);
  });

  it('reporting a client error never goes back through onFailure (no loop)', async () => {
    let failures = 0;
    const api = createHttpApi({
      baseUrl: 'https://x/functions/v1',
      getToken: async () => 'jwt',
      timezone: () => 'UTC',
      onFailure: () => failures++,
      fetch: async () => new Response('{}', { status: 500 }),
    });
    await api
      .reportClientError({
        source: 'front',
        module: 'app',
        code: 'front.app.unhandled',
        message: 'x',
        requestId: null,
        appVersion: '1',
      })
      .catch(() => 'expected in this test');
    expect(failures).toBe(0);
  });
});

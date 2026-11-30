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

  it('a 4xx is an info log, a 5xx or no network is an error', async () => {
    const refused = setup(403, { error: { code: 'account_required', message: 'x' } });
    await refused.api.getEngagement().catch(() => undefined);
    expect(refused.records).toContainEqual(
      expect.objectContaining({
        kind: 'log',
        level: 'info',
        message: 'api refused',
        attrs: { status: 403, code: 'account_required' },
      }),
    );
    expect(refused.records.some((r) => r.kind === 'error')).toBe(false);

    const down = setup(0);
    await down.api.getEngagement().catch(() => undefined);
    expect(down.records).toContainEqual(
      expect.objectContaining({ kind: 'error', errorName: 'ApiError' }),
    );
  });
});

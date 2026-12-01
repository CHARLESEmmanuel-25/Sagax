import { describe, expect, it } from 'vitest';
import { ApiError } from './errors.ts';
import { createHttpApi } from './http.ts';

type Call = { url: string; method: string; headers: Record<string, string>; body?: string };

function setup(
  respond: (call: Call) => Response | Promise<Response>,
  token: string | null = 'jwt-1',
) {
  const calls: Call[] = [];
  const api = createHttpApi({
    baseUrl: 'https://ref.supabase.co/functions/v1/',
    getToken: async () => token,
    timezone: () => 'Europe/Paris',
    fetch: async (url, init) => {
      const call: Call = {
        url: String(url),
        method: init?.method ?? 'GET',
        headers: Object.fromEntries(new Headers(init?.headers).entries()),
        ...(typeof init?.body === 'string' ? { body: init.body } : {}),
      };
      calls.push(call);
      return respond(call);
    },
  });
  return { api, calls };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('http api', () => {
  it('GET with the bearer token and the time zone', async () => {
    const { api, calls } = setup(() => json({ xp: 10 }));
    expect(await api.getEngagement()).toEqual({ xp: 10 });
    expect(calls[0]).toMatchObject({
      url: 'https://ref.supabase.co/functions/v1/api/me/engagement?timezone=Europe%2FParis',
      method: 'GET',
      headers: { authorization: 'Bearer jwt-1' },
    });
  });

  it('POST JSON bodies, with the time zone when the route needs it', async () => {
    const { api, calls } = setup(() =>
      json({ sessionId: 's1', mode: 'daily', questions: [] }, 201),
    );
    await api.startSession({ mode: 'daily' });
    expect(calls[0]).toMatchObject({
      url: 'https://ref.supabase.co/functions/v1/api/sessions',
      method: 'POST',
      headers: { 'content-type': 'application/json' },
    });
    expect(JSON.parse(calls[0]!.body!)).toEqual({ mode: 'daily', timezone: 'Europe/Paris' });
  });

  it('encodes path parameters', async () => {
    const { api, calls } = setup(() => json({ awarded: true, xp: 2 }));
    await api.readExplanation('s/1', 'q 2');
    expect(calls[0]?.url).toBe(
      'https://ref.supabase.co/functions/v1/api/sessions/s%2F1/explanations/q%202/read',
    );
  });

  it('204 → undefined', async () => {
    const { api } = setup(() => new Response(null, { status: 204 }));
    await expect(api.deleteAccount()).resolves.toBeUndefined();
  });

  it('no token yet → no authorization header', async () => {
    const { api, calls } = setup(() => json({ status: 'ok' }), null);
    await api.getMe().catch(() => undefined);
    expect(calls[0]?.headers.authorization).toBeUndefined();
  });

  it('maps the back error body to a typed ApiError', async () => {
    const { api } = setup(() =>
      json(
        { code: 'back.entitlements.quota_exceeded', message: 'No full test', requestId: 'r-back' },
        403,
      ),
    );
    const err = await api.startSession({ mode: 'full_test' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 403,
      code: 'back.entitlements.quota_exceeded',
      requestId: 'r-back',
      refused: true,
    });
  });

  it('old answer format still read (until the api function is redeployed)', async () => {
    const { api } = setup(() => json({ error: { code: 'premium_required', message: 'x' } }, 403));
    await expect(api.getStats()).rejects.toMatchObject({
      code: 'back.entitlements.premium_required',
    });
  });

  it('unknown error shapes and network failures still give an ApiError', async () => {
    const broken = setup(() => new Response('<html>', { status: 502 }));
    await expect(broken.api.getMe()).rejects.toMatchObject({
      status: 502,
      code: 'back.core.internal',
    });
    const odd = setup(() => json({ code: 'made.up.code' }, 418));
    await expect(odd.api.getMe()).rejects.toMatchObject({ code: 'front.api.bad_response' });

    const offline = setup(() => {
      throw new TypeError('Network request failed');
    });
    const err = await offline.api.getMe().catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 0, code: 'front.api.network', refused: false });
    // The request id of the call, to find it in the back's logs.
    expect((err as ApiError).requestId).toBe(offline.calls[0]?.headers['x-request-id']);
  });
});

describe('focus route', () => {
  it('GET /api/me/focus', async () => {
    const { api, calls } = setup(() => json({ categories: [] }));
    expect(await api.getFocus()).toEqual({ categories: [] });
    expect(calls[0]?.url).toBe('https://ref.supabase.co/functions/v1/api/me/focus');
  });
});

describe('stats route (Premium)', () => {
  it('GET /api/me/stats with the time zone', async () => {
    const { api, calls } = setup(() => json([]));
    expect(await api.getStats()).toEqual([]);
    expect(calls[0]?.url).toBe(
      'https://ref.supabase.co/functions/v1/api/me/stats?timezone=Europe%2FParis',
    );
  });
});

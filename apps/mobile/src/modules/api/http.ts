import { newRequestId, type Tracer } from '../tracer/index.ts';
import { ApiError, toApiError } from './errors.ts';
import type { SagaxApi } from './types.ts';

export type HttpApiOptions = {
  /** e.g. https://<ref>.supabase.co/functions/v1 (the function is mounted under /api). */
  baseUrl: string;
  /** Supabase access token; null before the first sign-in. */
  getToken: () => Promise<string | null>;
  /** IANA zone of the device, e.g. Europe/Paris. */
  timezone: () => string;
  fetch?: typeof fetch;
  /** Each call gets an x-request-id and a span named after its route pattern. */
  tracer?: Tracer;
  /** Every failed call goes to the error funnel (errors.capture), with its route pattern. */
  onFailure?: (err: ApiError, route: string) => void;
};

export function createHttpApi(options: HttpApiOptions): SagaxApi {
  const base = options.baseUrl.replace(/\/+$/, '');
  const doFetch = options.fetch ?? fetch;
  const p = encodeURIComponent;

  async function send<T>(method: string, path: string, body: unknown, requestId: string) {
    const token = await options.getToken();
    const headers: Record<string, string> = {
      'x-request-id': requestId,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    };
    let response: Response;
    try {
      response = await doFetch(`${base}/api${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ApiError(0, 'front.api.network', 'Network unavailable', requestId);
    }
    const result = { status: response.status, data: undefined as T };
    if (response.status === 204) return result;
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) throw toApiError(response.status, data, requestId);
    return { ...result, data: data as T };
  }

  /** route: the pattern used in traces (never the ids); path: the real URL path. */
  async function call<T>(method: string, route: string, path: string, body?: unknown): Promise<T> {
    const requestId = newRequestId();
    const tracer = options.tracer?.child(requestId);
    const attrs: Record<string, unknown> = {};
    const run = async () => {
      const result = await send<T>(method, path, body, requestId);
      attrs.status = result.status;
      return result.data;
    };
    try {
      return await (tracer ? tracer.span(`api ${method} ${route}`, attrs, run) : run());
    } catch (err) {
      const apiError =
        err instanceof ApiError
          ? err
          : new ApiError(0, 'front.api.bad_response', 'Unreadable answer', requestId);
      options.onFailure?.(apiError, `${method} ${route}`);
      throw apiError;
    }
  }

  const tz = () => `?timezone=${p(options.timezone())}`;
  const zone = () => ({ timezone: options.timezone() });

  return {
    getMe: () => call('GET', '/me', '/me'),
    linkAccount: () => call('POST', '/me/link', '/me/link', {}),
    deleteAccount: () => call('DELETE', '/me', '/me'),
    getEngagement: () => call('GET', '/me/engagement', `/me/engagement${tz()}`),
    getEntitlements: () => call('GET', '/me/entitlements', `/me/entitlements${tz()}`),
    getReadiness: () => call('GET', '/me/readiness', `/me/readiness${tz()}`),
    getFocus: () => call('GET', '/me/focus', '/me/focus'),
    getStats: () => call('GET', '/me/stats', `/me/stats${tz()}`),
    setTestDate: (r) => call('PUT', '/me/test-date', '/me/test-date', { ...r, ...zone() }),
    startSession: (r) => call('POST', '/sessions', '/sessions', { ...r, ...zone() }),
    completeSession: (id, r) =>
      call('POST', '/sessions/:id/complete', `/sessions/${p(id)}/complete`, { ...r, ...zone() }),
    // Straight to the back, outside the funnel (a failing report must not report itself).
    reportClientError: async (e) => {
      await send('POST', '/client-errors', e, e.requestId ?? newRequestId());
    },
    readExplanation: (sessionId, questionId) =>
      call(
        'POST',
        '/sessions/:id/explanations/:questionId/read',
        `/sessions/${p(sessionId)}/explanations/${p(questionId)}/read`,
        {},
      ),
  };
}

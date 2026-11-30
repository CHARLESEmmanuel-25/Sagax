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
  /** Extra headers per request (the tracer adds x-request-id). */
  headers?: () => Record<string, string>;
};

export function createHttpApi(options: HttpApiOptions): SagaxApi {
  const base = options.baseUrl.replace(/\/+$/, '');
  const doFetch = options.fetch ?? fetch;
  const p = encodeURIComponent;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await options.getToken();
    const headers: Record<string, string> = {
      ...options.headers?.(),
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
      throw new ApiError(0, 'network', 'Network unavailable');
    }
    if (response.status === 204) return undefined as T;
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) throw toApiError(response.status, data);
    return data as T;
  }

  const tz = () => `?timezone=${p(options.timezone())}`;

  return {
    getMe: () => call('GET', '/me'),
    linkAccount: () => call('POST', '/me/link', {}),
    deleteAccount: () => call('DELETE', '/me'),
    getEngagement: () => call('GET', `/me/engagement${tz()}`),
    getEntitlements: () => call('GET', `/me/entitlements${tz()}`),
    getReadiness: () => call('GET', `/me/readiness${tz()}`),
    setTestDate: (r) => call('PUT', '/me/test-date', { ...r, timezone: options.timezone() }),
    startSession: (r) => call('POST', '/sessions', { ...r, timezone: options.timezone() }),
    completeSession: (id, r) =>
      call('POST', `/sessions/${p(id)}/complete`, { ...r, timezone: options.timezone() }),
    readExplanation: (sessionId, questionId) =>
      call('POST', `/sessions/${p(sessionId)}/explanations/${p(questionId)}/read`, {}),
  };
}

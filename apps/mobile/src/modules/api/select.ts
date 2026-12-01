import { createFakeApi } from './fake.ts';
import { createHttpApi, type HttpApiOptions } from './http.ts';
import type { SagaxApi } from './types.ts';

export type ApiConfig = { mode?: string | undefined; url?: string | undefined };
type Deps = Pick<HttpApiOptions, 'getToken' | 'timezone'> & {
  tracer?: HttpApiOptions['tracer'];
  onFailure?: HttpApiOptions['onFailure'];
};

/** EXPO_PUBLIC_API_MODE: `fake` (default, no back needed) or `http` (needs EXPO_PUBLIC_API_URL). */
export function selectApi(config: ApiConfig, deps: Deps): { kind: 'fake' | 'http'; api: SagaxApi } {
  const mode = config.mode || 'fake';
  if (mode === 'fake') return { kind: 'fake', api: createFakeApi() };
  if (mode !== 'http')
    throw new Error(`EXPO_PUBLIC_API_MODE must be "fake" or "http", got "${mode}"`);
  if (!config.url)
    throw new Error('EXPO_PUBLIC_API_URL is required when EXPO_PUBLIC_API_MODE=http');
  return { kind: 'http', api: createHttpApi({ baseUrl: config.url, ...deps }) };
}

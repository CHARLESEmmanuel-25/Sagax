// Public API of the api module: the typed client of the back, real or fake.
export { ApiError, type ApiErrorCode } from './errors.ts';
export { createFakeApi, type FakeApiOptions } from './fake.ts';
export { createHttpApi, type HttpApiOptions } from './http.ts';
export { selectApi, type ApiConfig } from './select.ts';
export type { SagaxApi } from './types.ts';

/** Expo inlines EXPO_PUBLIC_* only when read literally like this. */
export const apiConfigFromEnv = () => ({
  mode: process.env.EXPO_PUBLIC_API_MODE,
  url: process.env.EXPO_PUBLIC_API_URL,
});

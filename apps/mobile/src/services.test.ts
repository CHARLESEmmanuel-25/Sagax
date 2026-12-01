import { describe, expect, it } from 'vitest';
import { createMemoryTracer } from './modules/tracer/index.ts';
import { createServices } from './services.ts';

const base = {
  tracer: createMemoryTracer().tracer,
  secureStore: {
    getItemAsync: async () => null,
    setItemAsync: async () => undefined,
    deleteItemAsync: async () => undefined,
  },
  settingsStore: {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  },
  timezone: () => 'Europe/Paris',
  today: () => '2026-12-01',
};

describe('createServices (EXPO_PUBLIC_* configuration)', () => {
  it('fake mode: fake auth and fake api, no network, works end to end', async () => {
    const services = createServices({}, base);
    expect(services.mode).toBe('fake');
    expect(await services.auth.ready()).toMatchObject({ isAnonymous: true });
    expect(await services.auth.getToken()).toBe('fake-token');
    expect((await services.api.getMe()).isAnonymous).toBe(true);
  });

  it('http mode needs the api URL and the Supabase settings', () => {
    expect(() =>
      createServices({ apiMode: 'http', apiUrl: 'https://x/functions/v1' }, base),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
    const services = createServices(
      {
        apiMode: 'http',
        apiUrl: 'https://x/functions/v1',
        supabaseUrl: 'https://x.supabase.co',
        supabaseKey: 'sb_publishable_x',
      },
      base,
    );
    expect(services.mode).toBe('http');
  });
});

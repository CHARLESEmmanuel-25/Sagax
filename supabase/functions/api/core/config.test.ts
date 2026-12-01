import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';
import { CodedError } from './errors.ts';

const base: Record<string, string> = {
  SUPABASE_URL: 'http://localhost:54321',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
};
const env =
  (extra: Record<string, string> = {}) =>
  (k: string) =>
    ({ ...base, ...extra })[k];

describe('config', () => {
  it('reads Supabase settings and defaults the log level', () => {
    expect(loadConfig(env())).toEqual({
      logLevel: 'info',
      supabaseUrl: 'http://localhost:54321',
      serviceRoleKey: 'service-key',
    });
  });

  it('reads LOG_LEVEL', () => {
    expect(loadConfig(env({ LOG_LEVEL: 'debug' })).logLevel).toBe('debug');
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() => loadConfig(env({ LOG_LEVEL: 'loud' }))).toThrow(CodedError);
  });

  it('requires the Supabase settings', () => {
    expect(() => loadConfig(() => undefined)).toThrow(/SUPABASE_URL/);
  });
});

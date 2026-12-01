import { describe, expect, it } from 'vitest';
import { ERROR_CATALOG, errorCode, isErrorCode, parseErrorCode, statusOf } from './index.ts';

describe('error catalog: one place for every code, front and back', () => {
  it('codes read source.module.name', () => {
    expect(errorCode('back', 'game', 'session_not_found')).toBe('back.game.session_not_found');
    expect(parseErrorCode('front.api.network')).toEqual({
      source: 'front',
      module: 'api',
      name: 'network',
    });
  });

  it('only catalog codes are codes (no free text)', () => {
    expect(isErrorCode('back.game.session_not_found')).toBe(true);
    expect(isErrorCode('back.game.whatever')).toBe(false);
    expect(isErrorCode('front.api.network')).toBe(true);
    expect(isErrorCode('Session not found')).toBe(false);
  });

  it('every back code has an HTTP status; 5xx only for our own bugs', () => {
    for (const [module, names] of Object.entries(ERROR_CATALOG.back))
      for (const [name, status] of Object.entries(names))
        expect([400, 401, 403, 404, 409, 429, 500], `${module}.${name}`).toContain(status);
    expect(statusOf('back.core.internal')).toBe(500);
    expect(statusOf('back.identity.account_required')).toBe(403);
    expect(statusOf('back.core.rate_limited')).toBe(429);
  });
});

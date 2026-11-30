import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.ts';
import { AppError } from './errors.ts';

describe('config', () => {
  it('uses defaults when the environment is empty', () => {
    expect(loadConfig(() => undefined)).toEqual({ logLevel: 'info' });
  });

  it('reads LOG_LEVEL', () => {
    expect(loadConfig((k) => (k === 'LOG_LEVEL' ? 'debug' : undefined)).logLevel).toBe('debug');
  });

  it('rejects an unknown LOG_LEVEL', () => {
    expect(() => loadConfig(() => 'loud')).toThrow(AppError);
  });
});

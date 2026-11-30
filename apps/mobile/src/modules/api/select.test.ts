import { describe, expect, it } from 'vitest';
import { selectApi } from './select.ts';

const deps = { getToken: async () => null, timezone: () => 'UTC' };

describe('selectApi (EXPO_PUBLIC_API_MODE)', () => {
  it('fake by default, so the app runs without a back', () => {
    expect(selectApi({}, deps).kind).toBe('fake');
    expect(selectApi({ mode: 'fake' }, deps).kind).toBe('fake');
  });

  it('http with EXPO_PUBLIC_API_URL', () => {
    expect(
      selectApi({ mode: 'http', url: 'https://ref.supabase.co/functions/v1' }, deps).kind,
    ).toBe('http');
  });

  it('http without a URL, or an unknown mode, is a configuration error', () => {
    expect(() => selectApi({ mode: 'http' }, deps)).toThrow(/EXPO_PUBLIC_API_URL/);
    expect(() => selectApi({ mode: 'prod' }, deps)).toThrow(/EXPO_PUBLIC_API_MODE/);
  });
});

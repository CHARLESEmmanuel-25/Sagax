import { describe, expect, it } from 'vitest';
import { createChunkedStorage, MAX_CHUNK, type KeyValueStore } from './chunked-storage.ts';

function memoryStore() {
  const data = new Map<string, string>();
  const store: KeyValueStore = {
    getItemAsync: async (k) => data.get(k) ?? null,
    setItemAsync: async (k, v) => {
      if (v.length > 2048) throw new Error('SecureStore limit');
      data.set(k, v);
    },
    deleteItemAsync: async (k) => void data.delete(k),
  };
  return { store, data };
}

describe('chunked secure storage (SecureStore values stay under 2048 bytes)', () => {
  it('round-trips a small value', async () => {
    const { store } = memoryStore();
    const s = createChunkedStorage(store);
    await s.setItem('sb-ref-auth-token', 'hello');
    expect(await s.getItem('sb-ref-auth-token')).toBe('hello');
  });

  it('splits a large session across several keys, each under the limit', async () => {
    const { store, data } = memoryStore();
    const s = createChunkedStorage(store);
    const big = 'x'.repeat(5000) + 'é'.repeat(300);
    await s.setItem('session', big);
    expect(await s.getItem('session')).toBe(big);
    for (const v of data.values()) expect(v.length).toBeLessThanOrEqual(MAX_CHUNK);
    expect(data.size).toBeGreaterThan(2);
  });

  it('a shorter value removes the extra chunks; removeItem clears everything', async () => {
    const { store, data } = memoryStore();
    const s = createChunkedStorage(store);
    await s.setItem('session', 'y'.repeat(6000));
    await s.setItem('session', 'short');
    expect(await s.getItem('session')).toBe('short');
    expect(data.size).toBe(2);
    await s.removeItem('session');
    expect(data.size).toBe(0);
    expect(await s.getItem('session')).toBeNull();
  });

  it('a missing chunk reads as no session (never a corrupted one)', async () => {
    const { store, data } = memoryStore();
    const s = createChunkedStorage(store);
    await s.setItem('session', 'z'.repeat(5000));
    data.delete('session.1');
    expect(await s.getItem('session')).toBeNull();
  });

  it('keys are made safe for SecureStore (letters, digits, . - _)', async () => {
    const { store, data } = memoryStore();
    await createChunkedStorage(store).setItem('sb:ref/auth token', 'v');
    expect([...data.keys()].every((k) => /^[\w.-]+$/.test(k))).toBe(true);
  });
});

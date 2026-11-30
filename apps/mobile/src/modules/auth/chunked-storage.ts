// expo-secure-store advises values under 2048 bytes; a Supabase session can be larger.
// The value is split into chunks stored under `<key>.<i>`, with the chunk count under `<key>`.

/** The subset of expo-secure-store we use (injected, so this stays testable). */
export type KeyValueStore = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

/** Up to 3 bytes per character in UTF-8: 600 characters stay under 2048 bytes. */
export const MAX_CHUNK = 600;

/** SecureStore keys accept letters, digits, '.', '-' and '_' only. */
const safe = (key: string) => key.replace(/[^\w.-]/g, '_');

export function createChunkedStorage(store: KeyValueStore) {
  const count = async (key: string) => Number((await store.getItemAsync(key)) ?? 0);

  async function removeItem(rawKey: string) {
    const key = safe(rawKey);
    const n = await count(key);
    for (let i = 0; i < n; i++) await store.deleteItemAsync(`${key}.${i}`);
    await store.deleteItemAsync(key);
  }

  return {
    async getItem(rawKey: string): Promise<string | null> {
      const key = safe(rawKey);
      const n = await count(key);
      if (!n) return null;
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const part = await store.getItemAsync(`${key}.${i}`);
        if (part === null) return null; // incomplete: better no session than a corrupted one
        parts.push(part);
      }
      return parts.join('');
    },
    async setItem(rawKey: string, value: string): Promise<void> {
      await removeItem(rawKey);
      const key = safe(rawKey);
      const chunks = value.match(new RegExp(`[\\s\\S]{1,${MAX_CHUNK}}`, 'g')) ?? [''];
      for (const [i, chunk] of chunks.entries()) await store.setItemAsync(`${key}.${i}`, chunk);
      await store.setItemAsync(key, String(chunks.length));
    },
    removeItem,
  };
}

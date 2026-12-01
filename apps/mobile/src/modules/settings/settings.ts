// Player settings kept on the phone (AsyncStorage in the app, a memory store in tests).
import { errors } from '../errors/index.ts';

export type Settings = { music: boolean; sounds: boolean; haptics: boolean };

export type SettingsStore = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export const DEFAULT_SETTINGS: Settings = { music: true, sounds: true, haptics: true };
const KEY = 'sagax.settings';

export function createSettings(store: SettingsStore) {
  async function load(): Promise<Settings> {
    const raw = await store.getItem(KEY).catch((e: unknown) => {
      errors.capture(e, { code: 'front.storage.read_failed' });
      return null;
    });
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const saved = JSON.parse(raw) as Partial<Settings>;
      const pick = (k: keyof Settings) =>
        typeof saved[k] === 'boolean' ? saved[k] : DEFAULT_SETTINGS[k];
      return { music: pick('music'), sounds: pick('sounds'), haptics: pick('haptics') };
    } catch (e) {
      errors.capture(e, { code: 'front.storage.read_failed' });
      return { ...DEFAULT_SETTINGS };
    }
  }
  return {
    load,
    async set(patch: Partial<Settings>): Promise<Settings> {
      const next = { ...(await load()), ...patch };
      await store.setItem(KEY, JSON.stringify(next));
      return next;
    },
    clear: () => store.removeItem(KEY),
  };
}

export type SettingsService = ReturnType<typeof createSettings>;

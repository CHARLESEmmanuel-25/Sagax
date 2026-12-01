import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, createSettings, type SettingsStore } from './settings.ts';

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const store: SettingsStore = {
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
  return { store, data };
}

describe('settings: music, sounds, vibrations, kept on the phone', () => {
  it('everything on at first launch', async () => {
    const settings = createSettings(memoryStore().store);
    expect(await settings.load()).toEqual({ music: true, sounds: true, haptics: true });
    expect(DEFAULT_SETTINGS).toEqual({ music: true, sounds: true, haptics: true });
  });

  it('a change is saved and read back by a new instance (next launch)', async () => {
    const { store } = memoryStore();
    const saved = await createSettings(store).set({ music: false });
    expect(saved).toEqual({ music: false, sounds: true, haptics: true });
    expect(await createSettings(store).load()).toEqual(saved);
  });

  it('a broken or partial value falls back to the defaults', async () => {
    expect(await createSettings(memoryStore({ 'sagax.settings': '{oops' }).store).load()).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(
      await createSettings(memoryStore({ 'sagax.settings': '{"sounds":false}' }).store).load(),
    ).toEqual({ music: true, sounds: false, haptics: true });
  });

  it('clear() forgets everything (reset the app)', async () => {
    const { store, data } = memoryStore();
    const settings = createSettings(store);
    await settings.set({ haptics: false });
    await settings.clear();
    expect(data.size).toBe(0);
    expect(await settings.load()).toEqual(DEFAULT_SETTINGS);
  });
});

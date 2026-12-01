import { describe, expect, it } from 'vitest';
import type { SettingsStore } from '../settings/index.ts';
import { createDailyTasks } from './tasks.ts';

function memoryStore() {
  const data = new Map<string, string>();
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

describe('daily tasks: ticked on the home screen once done today', () => {
  it('nothing done on a new day', async () => {
    const tasks = createDailyTasks(memoryStore().store, () => '2026-12-01');
    expect(await tasks.doneToday()).toEqual([]);
  });

  it('a finished session ticks its mode, once, and survives a restart', async () => {
    const { store } = memoryStore();
    const tasks = createDailyTasks(store, () => '2026-12-01');
    await tasks.markDone('daily');
    await tasks.markDone('sprint');
    await tasks.markDone('daily');
    expect(await createDailyTasks(store, () => '2026-12-01').doneToday()).toEqual([
      'daily',
      'sprint',
    ]);
  });

  it('the next day starts empty', async () => {
    const { store } = memoryStore();
    let day = '2026-12-01';
    const tasks = createDailyTasks(store, () => day);
    await tasks.markDone('training');
    day = '2026-12-02';
    expect(await tasks.doneToday()).toEqual([]);
    await tasks.markDone('sprint');
    expect(await tasks.doneToday()).toEqual(['sprint']);
  });

  it('placement is not a task; a broken value reads as nothing done; clear() forgets', async () => {
    const { store, data } = memoryStore();
    const tasks = createDailyTasks(store, () => '2026-12-01');
    await tasks.markDone('placement');
    expect(await tasks.doneToday()).toEqual([]);
    data.set('sagax.tasks', '{oops');
    expect(await tasks.doneToday()).toEqual([]);
    await tasks.markDone('daily');
    await tasks.clear();
    expect(data.size).toBe(0);
  });
});

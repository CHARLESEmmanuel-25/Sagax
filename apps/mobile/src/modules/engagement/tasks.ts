// Tasks of the day (home: daily session, sprint, full test, training), ticked once done today.
// The back does not say which modes were played today, so the phone remembers it.
import type { Mode } from '@sagax/shared';
import type { SettingsStore } from '../settings/index.ts';
import { errors } from '../errors/index.ts';

export type Task = Exclude<Mode, 'placement'>;
const TASKS: readonly Mode[] = ['daily', 'sprint', 'full_test', 'training'];
const KEY = 'sagax.tasks';

/** `today` = the player's local day, YYYY-MM-DD. */
export function createDailyTasks(store: SettingsStore, today: () => string) {
  async function read(): Promise<Task[]> {
    try {
      const saved = JSON.parse((await store.getItem(KEY)) ?? 'null') as {
        day: string;
        done: Task[];
      } | null;
      return saved?.day === today() ? saved.done : [];
    } catch (e) {
      errors.capture(e, { code: 'front.storage.read_failed' });
      return [];
    }
  }
  return {
    doneToday: read,
    async markDone(mode: Mode) {
      if (!TASKS.includes(mode)) return;
      const done = await read();
      if (done.includes(mode as Task)) return;
      await store.setItem(KEY, JSON.stringify({ day: today(), done: [...done, mode] }));
    },
    clear: () => store.removeItem(KEY),
  };
}

export type DailyTasks = ReturnType<typeof createDailyTasks>;

// Test double for the progress store. Not exported from index.ts.
import type { DayRecord } from './rules.ts';
import type { ProgressStore } from './types.ts';

export function createMemoryProgressStore(): ProgressStore {
  const dates = new Map<string, string>();
  const days = new Map<string, DayRecord>();
  return {
    getTestDate: async (userId) => dates.get(userId) ?? null,
    setTestDate: async (userId, date) =>
      void (date ? dates.set(userId, date) : dates.delete(userId)),
    getDays: async (userId, from, to) =>
      [...days.entries()]
        .filter(([k, d]) => k.startsWith(`${userId}/`) && d.day >= from && d.day <= to)
        .map(([, d]) => structuredClone(d)),
    saveDay: async (userId, record) =>
      void days.set(`${userId}/${record.day}`, structuredClone(record)),
  };
}

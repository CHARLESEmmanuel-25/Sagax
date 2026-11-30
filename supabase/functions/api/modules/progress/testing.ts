// Test double for the progress store. Not exported from index.ts.
import type { DayRecord } from './rules.ts';
import type { ProgressStore, TestInfo } from './types.ts';

export function createMemoryProgressStore(): ProgressStore {
  const tests = new Map<string, TestInfo>();
  const days = new Map<string, DayRecord>();
  return {
    getTest: async (userId) => tests.get(userId) ?? { date: null, type: null },
    setTest: async (userId, test) => void tests.set(userId, { ...test }),
    getDays: async (userId, from, to) =>
      [...days.entries()]
        .filter(([k, d]) => k.startsWith(`${userId}/`) && d.day >= from && d.day <= to)
        .map(([, d]) => structuredClone(d)),
    saveDay: async (userId, record) =>
      void days.set(`${userId}/${record.day}`, structuredClone(record)),
  };
}

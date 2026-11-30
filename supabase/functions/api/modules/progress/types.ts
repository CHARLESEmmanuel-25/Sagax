import type { DayRecord } from './rules.ts';

export interface ProgressStore {
  getTestDate(userId: string): Promise<string | null>;
  setTestDate(userId: string, date: string | null): Promise<void>;
  /** Days between from and to, both included ('YYYY-MM-DD'). */
  getDays(userId: string, from: string, to: string): Promise<DayRecord[]>;
  saveDay(userId: string, record: DayRecord): Promise<void>;
}

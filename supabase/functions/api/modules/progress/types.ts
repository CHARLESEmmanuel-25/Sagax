import type { TestType } from '@sagax/shared';
import type { DayRecord } from './rules.ts';

export type TestInfo = { date: string | null; type: TestType | null };

export interface ProgressStore {
  getTest(userId: string): Promise<TestInfo>;
  setTest(userId: string, test: TestInfo): Promise<void>;
  /** Days between from and to, both included ('YYYY-MM-DD'). */
  getDays(userId: string, from: string, to: string): Promise<DayRecord[]>;
  saveDay(userId: string, record: DayRecord): Promise<void>;
}

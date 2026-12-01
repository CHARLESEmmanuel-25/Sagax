import type {
  CategoryStatsView,
  EngagementView,
  PlanView,
  ProgressView,
  Readiness,
  TestType,
} from '@sagax/shared';
import { addDays, daysBetween, localDay } from '../../core/dates.ts';
import { CodedError } from '../../core/errors.ts';
import type { Subscriber } from '../../core/http.ts';
import {
  addSession,
  buildPlan,
  categoryStats,
  history,
  readinessScore,
  weakestCategory,
} from './rules.ts';
import type { ProgressStore } from './types.ts';

export type ProgressDeps = {
  store: ProgressStore;
  /** engagement's public API */
  getEngagement: (userId: string, timezone: string, now: Date) => Promise<EngagementView>;
  /** entitlements' public API */
  isPremium: (userId: string) => Promise<boolean>;
};

export type Viewer = { id: string; isAnonymous: boolean };

export function createProgress(deps: ProgressDeps) {
  const { store } = deps;
  const today = (now: Date, timezone: string) => localDay(now.toISOString(), timezone);
  const lastDays = (userId: string, day: string) => store.getDays(userId, addDays(day, -29), day);

  const requireAccount = (viewer: Viewer) => {
    if (viewer.isAnonymous)
      throw new CodedError(
        'back.identity.account_required',
        'Create an account to see your progress',
      );
  };
  const requirePremium = async (viewer: Viewer) => {
    requireAccount(viewer);
    if (!(await deps.isPremium(viewer.id)))
      throw new CodedError('back.entitlements.premium_required', 'Premium feature');
  };

  const subscribe: Subscriber = (bus) => {
    bus.subscribe('session.completed', async (event) => {
      const day = localDay(event.completedAt, event.timezone);
      const [existing] = await store.getDays(event.userId, day, day);
      await store.saveDay(event.userId, addSession(existing ?? null, event, day));
    });
  };

  /** F03: a future day in the player's time zone, or null; the test type is kept if not given. */
  async function setTestDate(
    userId: string,
    date: string | null,
    now: Date,
    timezone: string,
    type?: TestType,
  ) {
    if (date !== null && daysBetween(today(now, timezone), date) <= 0) {
      throw new CodedError('back.progress.test_date_past', 'The test date must be in the future');
    }
    const current = await store.getTest(userId);
    await store.setTest(userId, { date, type: type ?? current.type });
    return { testDate: date };
  }

  /** F28, everyone. The test type shows even without a date. */
  async function readiness(userId: string, now: Date, timezone: string): Promise<Readiness> {
    const day = today(now, timezone);
    const { date: testDate, type: testType } = await store.getTest(userId);
    if (!testDate || daysBetween(day, testDate) < 0) {
      return { testType, testDate: null, daysLeft: null, score: null };
    }
    return {
      testType,
      testDate,
      daysLeft: daysBetween(day, testDate),
      score: readinessScore(await lastDays(userId, day), day),
    };
  }

  /** F26, registered players. */
  async function progress(viewer: Viewer, now: Date, timezone: string): Promise<ProgressView> {
    requireAccount(viewer);
    const day = today(now, timezone);
    const e = await deps.getEngagement(viewer.id, timezone, now);
    return {
      level: e.level.level,
      title: e.level.title,
      xp: e.xp,
      totalCorrect: e.totalCorrect,
      streak: e.streak.days,
      sprintRecord: e.sprintRecord,
      medals: e.medals.filter((m) => m.earned).map(({ id, title }) => ({ id, title })),
      history: history(await lastDays(viewer.id, day), day),
    };
  }

  /** F27, Premium. */
  async function stats(viewer: Viewer, now: Date, timezone: string): Promise<CategoryStatsView> {
    await requirePremium(viewer);
    const day = today(now, timezone);
    return categoryStats(await lastDays(viewer.id, day), day);
  }

  /** F29, Premium. */
  async function plan(viewer: Viewer, now: Date, timezone: string): Promise<PlanView> {
    await requirePremium(viewer);
    const day = today(now, timezone);
    const days = await lastDays(viewer.id, day);
    const { date: testDate } = await store.getTest(viewer.id);
    return {
      testDate,
      days: buildPlan(
        day,
        testDate,
        days.find((d) => d.day === day) ?? null,
        weakestCategory(days, day),
      ),
    };
  }

  return { subscribe, setTestDate, readiness, progress, stats, plan };
}

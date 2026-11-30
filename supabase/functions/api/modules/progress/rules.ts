// Progress rules: pure functions only.
import { CATEGORIES, type Category, type Mode } from '@sagax/shared';
import { addDays, daysBetween } from '../../core/dates.ts';
import type { AppEvent } from '../../core/events.ts';

type Completed = Extract<AppEvent, { type: 'session.completed' }>;
type CategoryDay = { answered: number; correct: number; difficultySum: number };

/** One player-day, in the player's time zone. */
export type DayRecord = {
  day: string;
  sessions: number;
  answered: number;
  correct: number;
  categories: Partial<Record<Category, CategoryDay>>;
  modes: Partial<Record<Exclude<Mode, 'training'>, number>> & { training?: Category[] };
};

export function addSession(record: DayRecord | null, event: Completed, day: string): DayRecord {
  const rec: DayRecord = record
    ? structuredClone(record)
    : { day, sessions: 0, answered: 0, correct: 0, categories: {}, modes: {} };
  rec.sessions++;
  for (const a of event.answers) {
    const c = (rec.categories[a.category] ??= { answered: 0, correct: 0, difficultySum: 0 });
    c.answered++;
    c.difficultySum += a.difficulty;
    rec.answered++;
    if (a.correct) {
      c.correct++;
      rec.correct++;
    }
  }
  if (event.mode === 'training') {
    const category = event.answers[0]?.category;
    if (category && !rec.modes.training?.includes(category)) {
      rec.modes.training = [...(rec.modes.training ?? []), category];
    }
  } else {
    rec.modes[event.mode] = (rec.modes[event.mode] ?? 0) + 1;
  }
  return rec;
}

const inWindow = (days: DayRecord[], today: string, size: number) =>
  days.filter((d) => {
    const ago = daysBetween(d.day, today);
    return ago >= 0 && ago < size;
  });

function totals(days: DayRecord[], category: Category): CategoryDay {
  return days.reduce(
    (t, d) => {
      const c = d.categories[category];
      return c
        ? {
            answered: t.answered + c.answered,
            correct: t.correct + c.correct,
            difficultySum: t.difficultySum + c.difficultySum,
          }
        : t;
    },
    { answered: 0, correct: 0, difficultySum: 0 },
  );
}

const READINESS_DAYS = 14;
const FULL_WEIGHT_ANSWERS = 10;

/** rate × level coefficient (0.6 / 0.8 / 1 at mean level 1 / 2 / 3) × min(1, n/10). 0 if never played. */
function categoryReadiness(t: CategoryDay): number {
  if (t.answered === 0) return 0;
  const meanLevel = t.difficultySum / t.answered;
  const coefficient = 0.4 + 0.2 * meanLevel;
  const weight = Math.min(1, t.answered / FULL_WEIGHT_ANSWERS);
  return (t.correct / t.answered) * coefficient * weight;
}

/** F28: score out of 100 on the last 14 days, the 4 categories weigh the same. */
export function readinessScore(days: DayRecord[], today: string): number {
  const recent = inWindow(days, today, READINESS_DAYS);
  const mean =
    CATEGORIES.reduce((sum, c) => sum + categoryReadiness(totals(recent, c)), 0) /
    CATEGORIES.length;
  return Math.min(100, Math.max(0, Math.round(mean * 100)));
}

/** Weakest category for training: never played first, then the lowest readiness. */
export function weakestCategory(days: DayRecord[], today: string): Category {
  const recent = inWindow(days, today, READINESS_DAYS);
  const score = (c: Category) => {
    const t = totals(recent, c);
    return t.answered === 0 ? -1 : categoryReadiness(t);
  };
  return [...CATEGORIES].sort((a, b) => score(a) - score(b))[0]!;
}

const percent = (correct: number, answered: number) =>
  answered ? Math.round((100 * correct) / answered) : null;

/** F27: success rate per category on 14 days, and the daily rate of the last 7 days. */
export function categoryStats(days: DayRecord[], today: string) {
  const recent = inWindow(days, today, READINESS_DAYS);
  const byDay = new Map(days.map((d) => [d.day, d]));
  return CATEGORIES.map((category) => {
    const t = totals(recent, category);
    const trend = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      const c = byDay.get(day)?.categories[category];
      return { day, rate: c ? percent(c.correct, c.answered) : null };
    });
    return {
      category,
      answered: t.answered,
      correct: t.correct,
      rate: percent(t.correct, t.answered),
      trend,
    };
  });
}

/** F26: the last 30 days, oldest first. */
export function history(days: DayRecord[], today: string) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  return Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29);
    const d = byDay.get(day);
    return {
      day,
      sessions: d?.sessions ?? 0,
      answered: d?.answered ?? 0,
      correct: d?.correct ?? 0,
    };
  });
}

export type PlanTask =
  | { kind: 'daily' | 'sprint' | 'full_test'; done: boolean }
  | { kind: 'training'; category: Category; done: boolean };

const MAX_PLAN_DAYS = 120;

/**
 * F29: from today to the day before the test, 3 tasks a day; a full test replaces the
 * sprint at J-7, J-14… Only today can already be ticked (from what was played today).
 */
export function buildPlan(
  today: string,
  testDate: string | null,
  todayRecord: DayRecord | null,
  weakest: Category,
): { day: string; tasks: PlanTask[] }[] {
  if (!testDate) return [];
  const length = Math.min(MAX_PLAN_DAYS, daysBetween(today, testDate));
  return Array.from({ length: Math.max(0, length) }, (_, i) => {
    const day = addDays(today, i);
    const played = day === today ? todayRecord?.modes : undefined;
    const fullTestDay = daysBetween(day, testDate) % 7 === 0;
    const tasks: PlanTask[] = [
      { kind: 'daily', done: (played?.daily ?? 0) > 0 },
      fullTestDay
        ? { kind: 'full_test', done: (played?.full_test ?? 0) > 0 }
        : { kind: 'sprint', done: (played?.sprint ?? 0) > 0 },
      { kind: 'training', category: weakest, done: played?.training?.includes(weakest) ?? false },
    ];
    return { day, tasks };
  });
}

// Engagement rules: pure functions only (no I/O, no clock).
import type { Category, Difficulty, Medal, MedalId, Mode, SessionReward } from '@sagax/shared';
import { CATEGORIES } from '@sagax/shared';

export type EngagementState = {
  xp: number;
  streak: number;
  lastActiveDay: string | null;
  /** ISO week (e.g. 2026-W49) whose missed day was already covered. */
  freezeWeek: string | null;
  goalDay: string | null;
  goalCorrect: number;
  goalDays: number;
  sessions: number;
  perfectSessions: number;
  fullTests: number;
  totalCorrect: number;
  bestSprint: number;
  categories: Category[];
  medals: MedalId[];
};

export const INITIAL_STATE: EngagementState = {
  xp: 0,
  streak: 0,
  lastActiveDay: null,
  freezeWeek: null,
  goalDay: null,
  goalCorrect: 0,
  goalDays: 0,
  sessions: 0,
  perfectSessions: 0,
  fullTests: 0,
  totalCorrect: 0,
  bestSprint: 0,
  categories: [],
  medals: [],
};

export type AnsweredQuestion = {
  category: Category;
  difficulty: Difficulty;
  correct: boolean;
  timeMs: number;
};

/** answers: in the order they were given; total: questions in the session. */
export type SessionInput = { mode: Mode; total: number; answers: AnsweredQuestion[] };

export const DAILY_GOAL = 20;
const BONUS = { perfect: 50, record: 30, dailyGoal: 50 } as const;
const FAST_MS = 8_000;

const multiplier = (inARow: number) => (inARow >= 10 ? 3 : inARow >= 5 ? 2 : inARow >= 3 ? 1.5 : 1);

/** 10 × difficulty, +5 under 8 s, × combo multiplier (reset by a mistake). */
export function answerXp(answers: Omit<AnsweredQuestion, 'category'>[]): number {
  let inARow = 0;
  let xp = 0;
  for (const a of answers) {
    if (!a.correct) {
      inARow = 0;
      continue;
    }
    inARow++;
    const base = 10 * a.difficulty + (a.timeMs < FAST_MS ? 5 : 0);
    xp += Math.round(base * multiplier(inARow));
  }
  return xp;
}

// Placeholder titles between the two given by the spec (« Débutant » … « Esprit brillant »).
const LEVEL_TITLES = [
  'Débutant',
  'Curieux',
  'Apprenti',
  'Appliqué',
  'Méthodique',
  'Affûté',
  'Stratège',
  'Expert',
  'Virtuose',
  'Esprit brillant',
];
const threshold = (n: number) => 50 * n * (n - 1);

export function levelFor(xp: number) {
  let level = 1;
  while (level < LEVEL_TITLES.length && xp >= threshold(level + 1)) level++;
  return {
    level,
    title: LEVEL_TITLES[level - 1]!,
    levelStartXp: threshold(level),
    nextLevelXp: level < LEVEL_TITLES.length ? threshold(level + 1) : null,
  };
}

// Placeholder list: the spec gives 14 medals in these families, without the exact list.
export const MEDALS: (Medal & { earned: (s: EngagementState) => boolean })[] = [
  { id: 'first_step', title: 'Premier pas', earned: (s) => s.sessions >= 1 },
  { id: 'streak_3', title: '3 jours de suite', earned: (s) => s.streak >= 3 },
  { id: 'streak_7', title: 'Une semaine de suite', earned: (s) => s.streak >= 7 },
  { id: 'streak_30', title: 'Un mois de suite', earned: (s) => s.streak >= 30 },
  { id: 'perfect_1', title: 'Sans-faute', earned: (s) => s.perfectSessions >= 1 },
  { id: 'perfect_10', title: 'Perfectionniste', earned: (s) => s.perfectSessions >= 10 },
  { id: 'sprint_15', title: 'Éclair', earned: (s) => s.bestSprint >= 15 },
  { id: 'sprint_25', title: 'Foudre', earned: (s) => s.bestSprint >= 25 },
  { id: 'goal_7', title: 'Régulier', earned: (s) => s.goalDays >= 7 },
  { id: 'goal_30', title: 'Assidu', earned: (s) => s.goalDays >= 30 },
  { id: 'correct_100', title: 'Centurion', earned: (s) => s.totalCorrect >= 100 },
  { id: 'correct_1000', title: 'Millier', earned: (s) => s.totalCorrect >= 1000 },
  {
    id: 'all_categories',
    title: 'Touche-à-tout',
    earned: (s) => s.categories.length === CATEGORIES.length,
  },
  { id: 'full_test', title: 'Prêt pour le jour J', earned: (s) => s.fullTests >= 1 },
];

// --- days ---

const toUtc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const addDays = (day: string, n: number) =>
  new Date(toUtc(day) + n * 86_400_000).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) =>
  Math.round((toUtc(to) - toUtc(from)) / 86_400_000);

export function isoWeek(day: string): string {
  const d = new Date(toUtc(day));
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of the same week
  const year = d.getUTCFullYear();
  const week = 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / 604_800_000);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Calendar day of an instant in the player's time zone (Europe/Paris if unknown). */
export function localDay(isoInstant: string, timezone: string): string {
  const format = (timeZone: string) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(isoInstant));
  try {
    return format(timezone);
  } catch {
    return format('Europe/Paris');
  }
}

function nextStreak(s: EngagementState, day: string) {
  if (s.lastActiveDay === null)
    return { streak: 1, freezeWeek: s.freezeWeek, extended: true, dayCovered: false };
  const gap = daysBetween(s.lastActiveDay, day);
  if (gap <= 0)
    return { streak: s.streak, freezeWeek: s.freezeWeek, extended: false, dayCovered: false };
  if (gap === 1)
    return { streak: s.streak + 1, freezeWeek: s.freezeWeek, extended: true, dayCovered: false };
  const missedWeek = isoWeek(addDays(s.lastActiveDay, 1));
  if (gap === 2 && s.freezeWeek !== missedWeek) {
    return { streak: s.streak + 1, freezeWeek: missedWeek, extended: true, dayCovered: true };
  }
  // Streak lost: XP and medals are kept (no punishment).
  return { streak: 1, freezeWeek: s.freezeWeek, extended: true, dayCovered: false };
}

/** One completed session on a given local day → new state + what to show in the summary. */
export function applySession(
  before: EngagementState,
  input: SessionInput,
  day: string,
): { state: EngagementState; reward: SessionReward } {
  const correct = input.answers.filter((a) => a.correct).length;
  const perfect = input.total > 0 && correct === input.total;
  const streak = nextStreak(before, day);

  const goalBefore = before.goalDay === day ? before.goalCorrect : 0;
  const goalCorrect = goalBefore + correct;
  const goalJustReached = goalBefore < DAILY_GOAL && goalCorrect >= DAILY_GOAL;

  const isSprint = input.mode === 'sprint';
  const newRecord = isSprint && correct > before.bestSprint;

  const answers = answerXp(input.answers);
  const bonuses = {
    perfect: perfect ? BONUS.perfect : 0,
    record: newRecord ? BONUS.record : 0,
    dailyGoal: goalJustReached ? BONUS.dailyGoal : 0,
  };
  const gained = answers + bonuses.perfect + bonuses.record + bonuses.dailyGoal;

  const updated: EngagementState = {
    ...before,
    xp: before.xp + gained,
    streak: streak.streak,
    lastActiveDay: before.lastActiveDay && before.lastActiveDay > day ? before.lastActiveDay : day,
    freezeWeek: streak.freezeWeek,
    goalDay: day,
    goalCorrect,
    goalDays: before.goalDays + (goalJustReached ? 1 : 0),
    sessions: before.sessions + 1,
    perfectSessions: before.perfectSessions + (perfect ? 1 : 0),
    fullTests: before.fullTests + (input.mode === 'full_test' ? 1 : 0),
    totalCorrect: before.totalCorrect + correct,
    bestSprint: newRecord ? correct : before.bestSprint,
    categories: CATEGORIES.filter(
      (c) =>
        before.categories.includes(c) || input.answers.some((a) => a.correct && a.category === c),
    ),
  };
  const newMedals = MEDALS.filter((m) => !before.medals.includes(m.id) && m.earned(updated));
  const state = { ...updated, medals: [...before.medals, ...newMedals.map((m) => m.id)] };
  const level = levelFor(state.xp);

  return {
    state,
    reward: {
      xp: { answers, bonuses, total: gained },
      level: { ...level, xp: state.xp, leveledUp: level.level > levelFor(before.xp).level },
      streak: { days: streak.streak, extended: streak.extended, dayCovered: streak.dayCovered },
      dailyGoal: {
        correct: goalCorrect,
        target: DAILY_GOAL,
        reached: goalCorrect >= DAILY_GOAL,
        justReached: goalJustReached,
      },
      sprintRecord: isSprint ? { best: state.bestSprint, isNew: newRecord } : null,
      newMedals: newMedals.map(({ id, title }) => ({ id, title })),
    },
  };
}

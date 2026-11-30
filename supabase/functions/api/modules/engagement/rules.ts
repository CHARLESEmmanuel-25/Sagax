// Engagement rules: pure functions only (no I/O, no clock).
import type { Category, Difficulty, Medal, MedalId, Mode, SessionReward } from '@sagax/shared';
import { CATEGORIES } from '@sagax/shared';
import { addDays, daysBetween, isoWeek } from '../../core/dates.ts';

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
  totalCorrect: number;
  /** Right answers at difficulty 3, all time (hard_10). */
  hardCorrect: number;
  bestSprint: number;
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
  totalCorrect: 0,
  hardCorrect: 0,
  bestSprint: 0,
  medals: [],
};

export type AnsweredQuestion = {
  category: Category;
  difficulty: Difficulty;
  correct: boolean;
  timeMs: number;
};

/** answers: in the order they were given; total: questions in the session. */
export type SessionInput = {
  mode: Mode;
  total: number;
  answers: AnsweredQuestion[];
  /** Questions per category in the session (sprint: answered ones). */
  categoryTotals: Partial<Record<Category, number>>;
};

export const DAILY_GOAL = 20;
export const CURIOSITY_XP = 2;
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

const LEVEL_TITLES = [
  'Débutant',
  'Curieux',
  'Apprenti',
  'Candidat',
  'Candidat solide',
  'Analyste',
  'Stratège',
  'Expert',
  'Maître du raisonnement',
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

/** What a medal looks at: the state after the session, and the session itself. */
type SessionFacts = SessionInput & { correct: number; bestCombo: number };

const PERFECT_MIN_QUESTIONS = 10;
const ALL_ROUND_RATE = 0.8;

const allRound = (x: SessionFacts) =>
  x.mode === 'full_test' &&
  CATEGORIES.every((c) => {
    const total = x.categoryTotals[c] ?? 0;
    const right = x.answers.filter((a) => a.correct && a.category === c).length;
    return total > 0 && right / total >= ALL_ROUND_RATE;
  });

export const MEDALS: (Medal & { earned: (s: EngagementState, x: SessionFacts) => boolean })[] = [
  { id: 'first_step', title: 'Premier pas', earned: (s) => s.sessions >= 1 },
  { id: 'combo_5', title: 'En rythme', earned: (_, x) => x.bestCombo >= 5 },
  { id: 'combo_10', title: 'Inarrêtable', earned: (_, x) => x.bestCombo >= 10 },
  {
    id: 'perfect',
    title: 'Sans faute',
    earned: (_, x) =>
      (x.mode === 'full_test' || x.mode === 'training') &&
      x.total >= PERFECT_MIN_QUESTIONS &&
      x.correct === x.total,
  },
  { id: 'sprint_15', title: 'Éclair', earned: (_, x) => x.mode === 'sprint' && x.correct >= 15 },
  { id: 'sprint_25', title: 'Foudre', earned: (_, x) => x.mode === 'sprint' && x.correct >= 25 },
  { id: 'daily_goal', title: 'Objectif tenu', earned: (s) => s.goalDays >= 1 },
  { id: 'streak_3', title: 'Régulier', earned: (s) => s.streak >= 3 },
  { id: 'streak_7', title: 'Une semaine', earned: (s) => s.streak >= 7 },
  { id: 'correct_100', title: 'Centurion', earned: (s) => s.totalCorrect >= 100 },
  { id: 'correct_500', title: 'Marathonien', earned: (s) => s.totalCorrect >= 500 },
  { id: 'hard_10', title: 'Haut niveau', earned: (s) => s.hardCorrect >= 10 },
  { id: 'all_round', title: 'Polyvalent', earned: (_, x) => allRound(x) },
  { id: 'level_5', title: 'Niveau 5', earned: (s) => levelFor(s.xp).level >= 5 },
];

/** Longest run of right answers in the session. */
function bestCombo(answers: AnsweredQuestion[]): number {
  let best = 0;
  let run = 0;
  for (const a of answers) {
    run = a.correct ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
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
    totalCorrect: before.totalCorrect + correct,
    hardCorrect:
      before.hardCorrect + input.answers.filter((a) => a.correct && a.difficulty === 3).length,
    bestSprint: newRecord ? correct : before.bestSprint,
  };
  const facts: SessionFacts = { ...input, correct, bestCombo: bestCombo(input.answers) };
  const newMedals = MEDALS.filter((m) => !before.medals.includes(m.id) && m.earned(updated, facts));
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

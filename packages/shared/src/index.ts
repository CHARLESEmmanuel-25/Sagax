// Types of the API contract shared by the app and the back. Types only.

export type HealthResponse = {
  status: 'ok';
};

export const CATEGORIES = ['sequence', 'verbal', 'numeric', 'deduction'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Difficulty = 1 | 2 | 3;

export type Question = {
  id: string;
  category: Category;
  difficulty: Difficulty;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
};

export type Provider = 'apple' | 'google' | 'email';

/** GET /api/me, POST /api/me/link */
export type Profile = {
  userId: string;
  isAnonymous: boolean;
  providers: Provider[];
  createdAt: string;
  linkedAt: string | null;
};

// --- Sessions (game) ---

export type Mode = 'daily' | 'sprint' | 'full_test' | 'training' | 'placement';

/** POST /api/sessions */
export type CreateSessionRequest = {
  mode: Mode;
  /** Required for training. */
  category?: Category;
  /** For the weekly full-test quota. Default Europe/Paris. */
  timezone?: string;
};
export type CreateSessionResponse = { sessionId: string; mode: Mode; questions: Question[] };

/** POST /api/sessions/:id/complete. Unanswered questions are simply left out. */
export type AnswerInput = { questionId: string; choiceIndex: number; timeMs: number };
export type CompleteSessionRequest = { answers: AnswerInput[]; timezone?: string };

export type CategoryScore = { category: Category; correct: number; total: number };

// --- Rewards (engagement) ---

export type MedalId =
  | 'first_step'
  | 'combo_5'
  | 'combo_10'
  | 'perfect'
  | 'sprint_15'
  | 'sprint_25'
  | 'daily_goal'
  | 'streak_3'
  | 'streak_7'
  | 'correct_100'
  | 'correct_500'
  | 'hard_10'
  | 'all_round'
  | 'level_5';

export type Medal = { id: MedalId; title: string };

export type SessionReward = {
  xp: {
    answers: number;
    bonuses: { perfect: number; record: number; dailyGoal: number };
    total: number;
  };
  level: {
    level: number;
    title: string;
    xp: number;
    levelStartXp: number;
    nextLevelXp: number | null;
    leveledUp: boolean;
  };
  streak: { days: number; extended: boolean; dayCovered: boolean };
  dailyGoal: { correct: number; target: number; reached: boolean; justReached: boolean };
  sprintRecord: { best: number; isNew: boolean } | null;
  newMedals: Medal[];
};

/** Response of POST /api/sessions/:id/complete: the end-of-session summary. */
export type SessionSummary = {
  sessionId: string;
  mode: Mode;
  score: { correct: number; total: number; percent: number };
  byCategory: CategoryScore[];
  /** Placement test only: the starting difficulty it set. */
  startingLevel?: Difficulty;
  reward: SessionReward;
};

/** POST /api/sessions/:id/explanations/:questionId/read (registered players only) */
export type ExplanationReadResponse = { awarded: boolean; xp: number };

/** GET /api/me/engagement?timezone=… — home and progress screens. */
export type EngagementView = {
  xp: number;
  level: { level: number; title: string; levelStartXp: number; nextLevelXp: number | null };
  streak: { days: number; activeToday: boolean };
  dailyGoal: { correct: number; target: number; reached: boolean };
  sprintRecord: number;
  totalCorrect: number;
  medals: (Medal & { earned: boolean })[];
  sax: { headScale: number; asleep: boolean };
};

/** GET /api/me/entitlements?timezone=… */
export type Entitlements = {
  premium: boolean;
  trial: boolean;
  /** End of the current or last paid period. */
  premiumUntil: string | null;
  /** null = unlimited (Premium). */
  fullTestsLeft: number | null;
};

// --- Progress ---

/** PUT /api/me/test-date — a future day, or null to remove it. */
/** Onboarding 1/3: company test (e.g. SHL), public exam, or no test planned. */
export type TestType = 'company' | 'public_exam' | 'none';

/** testType left out = unchanged. */
export type TestDateRequest = { date: string | null; testType?: TestType; timezone?: string };
export type TestDateResponse = { testDate: string | null };

/** GET /api/me/readiness?timezone=… (everyone, home screen). All null without a test date. */
export type Readiness = {
  testType: TestType | null;
  testDate: string | null;
  daysLeft: number | null;
  score: number | null;
};

/** GET /api/me/focus: the 2 categories the daily session favours (rate in %, null if never played). */
export type Focus = { categories: { category: Category; rate: number | null }[] };

/** GET /api/me/progress?timezone=… (registered players). */
export type ProgressView = {
  level: number;
  title: string;
  xp: number;
  totalCorrect: number;
  streak: number;
  sprintRecord: number;
  medals: Medal[];
  history: { day: string; sessions: number; answered: number; correct: number }[];
};

/** GET /api/me/stats?timezone=… (Premium). Rates in %, null without answers. */
export type CategoryStatsView = {
  category: Category;
  answered: number;
  correct: number;
  rate: number | null;
  trend: { day: string; rate: number | null }[];
}[];

/** GET /api/me/plan?timezone=… (Premium). */
export type PlanView = {
  testDate: string | null;
  days: {
    day: string;
    tasks: (
      | { kind: 'daily' | 'sprint' | 'full_test'; done: boolean }
      | { kind: 'training'; category: Category; done: boolean }
    )[];
  }[];
};

// --- XP rule (shared: the back computes it, the app shows it live during a session) ---

/** Combo multiplier: ×1,5 from 3 right answers in a row, ×2 from 5, ×3 from 10. */
export const comboMultiplier = (inARow: number) =>
  inARow >= 10 ? 3 : inARow >= 5 ? 2 : inARow >= 3 ? 1.5 : 1;

/** 10 × difficulty, +5 under 8 s, × combo multiplier (reset by a mistake). */
export function answerXp(
  answers: { difficulty: Difficulty; correct: boolean; timeMs: number }[],
): number {
  let inARow = 0;
  let xp = 0;
  for (const a of answers) {
    if (!a.correct) {
      inARow = 0;
      continue;
    }
    inARow++;
    const base = 10 * a.difficulty + (a.timeMs < 8_000 ? 5 : 0);
    xp += Math.round(base * comboMultiplier(inARow));
  }
  return xp;
}

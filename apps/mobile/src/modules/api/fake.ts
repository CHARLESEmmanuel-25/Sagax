// In-memory stand-in for the back, to build and test screens without it.
// Approximate rules on purpose: the back stays the reference for XP, levels and medals.
import type {
  AppError,
  Category,
  EngagementView,
  MedalId,
  Mode,
  Profile,
  Question,
  SessionSummary,
  TestType,
} from '@sagax/shared';
import { CATEGORIES } from '@sagax/shared';
import { ApiError } from './errors.ts';
import type { SagaxApi } from './types.ts';

const SIZE: Record<Mode, number> = {
  placement: 6,
  daily: 10,
  sprint: 30,
  full_test: 20,
  training: 10,
};
const TITLES = [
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
const MEDALS: [MedalId, string][] = [
  ['first_step', 'Premier pas'],
  ['combo_5', 'En rythme'],
  ['combo_10', 'Inarrêtable'],
  ['perfect', 'Sans faute'],
  ['sprint_15', 'Éclair'],
  ['sprint_25', 'Foudre'],
  ['daily_goal', 'Objectif tenu'],
  ['streak_3', 'Régulier'],
  ['streak_7', 'Une semaine'],
  ['correct_100', 'Centurion'],
  ['correct_500', 'Marathonien'],
  ['hard_10', 'Haut niveau'],
  ['all_round', 'Polyvalent'],
  ['level_5', 'Niveau 5'],
];
const SYNONYMS = [
  ['rapide', 'véloce'],
  ['content', 'joyeux'],
  ['débuter', 'commencer'],
  ['habile', 'adroit'],
  ['calme', 'serein'],
  ['briser', 'casser'],
  ['erreur', 'faute'],
  ['bâtir', 'construire'],
  ['bizarre', 'étrange'],
  ['célèbre', 'renommé'],
] as const;
const NAMES = [
  'Alice',
  'Bruno',
  'Chloé',
  'David',
  'Emma',
  'Farid',
  'Gaëlle',
  'Hugo',
  'Inès',
  'Jules',
];

const threshold = (n: number) => 50 * n * (n - 1);
const levelOf = (xp: number) => {
  let level = 1;
  while (level < 10 && xp >= threshold(level + 1)) level++;
  return {
    level,
    title: TITLES[level - 1]!,
    levelStartXp: threshold(level),
    nextLevelXp: level < 10 ? threshold(level + 1) : null,
  };
};

/** n-th question of a category: deterministic, always a different prompt. */
function makeQuestion(category: Category, n: number, id: string): Question {
  const rotate = (answer: string, wrong: string[]) => {
    const choices = [answer, ...wrong];
    const k = n % 4;
    const rotated = [...choices.slice(k), ...choices.slice(0, k)];
    return { choices: rotated, answerIndex: rotated.indexOf(answer) };
  };
  const base = { id, category, difficulty: 1 as const };
  switch (category) {
    case 'sequence': {
      const step = 2 + (n % 7);
      const start = 1 + n;
      const terms = [0, 1, 2, 3].map((i) => start + i * step);
      const a = start + 4 * step;
      return {
        ...base,
        prompt: `Quel nombre vient ensuite : ${terms.join(', ')}, … ?`,
        ...rotate(String(a), [String(a + 1), String(a - 1), String(a + step)]),
        explanation: `On ajoute ${step} à chaque fois : ${a}.`,
      };
    }
    case 'numeric': {
      const x = 12 + n;
      const y = 7 + ((n * 3) % 40);
      const a = x + y;
      return {
        ...base,
        prompt: `Combien font ${x} + ${y} ?`,
        ...rotate(String(a), [String(a + 10), String(a - 1), String(a + 1)]),
        explanation: `${x} + ${y} = ${a}.`,
      };
    }
    case 'verbal': {
      const [word, answer] = SYNONYMS[n % SYNONYMS.length]!;
      const others = SYNONYMS.filter((s) => s[0] !== word)
        .slice(0, 3)
        .map((s) => s[1]);
      const round = Math.floor(n / SYNONYMS.length);
      const prompt =
        round === 0
          ? `Quel mot a le même sens que « ${word} » ?`
          : `Synonyme de « ${word} » (série ${round + 1}) ?`;
      return {
        ...base,
        prompt,
        ...rotate(answer, others),
        explanation: `« ${word} » et « ${answer} » ont le même sens.`,
      };
    }
    case 'deduction': {
      const [a, b, c, d] = [0, 1, 2, 3].map((i) => NAMES[(n + i * 3) % NAMES.length]!);
      return {
        ...base,
        prompt: `Course n°${n + 1} : ${a} arrive avant ${b}. ${b} arrive avant ${c}. ${c} arrive avant ${d}. Qui arrive en premier ?`,
        ...rotate(a!, [b!, c!, d!]),
        explanation: `Ordre d'arrivée : ${a}, ${b}, ${c}, ${d}. ${a} arrive donc en premier.`,
      };
    }
  }
}

export type FakeApiOptions = { registered?: boolean; premium?: boolean; now?: () => Date };

export function createFakeApi(options: FakeApiOptions = {}): SagaxApi {
  const now = options.now ?? (() => new Date());
  /** Front errors « sent to the back » (dev and tests). */
  const reported: AppError[] = [];
  const today = () => now().toISOString().slice(0, 10);
  const profile: Profile = {
    userId: 'fake-user',
    isAnonymous: !options.registered,
    providers: options.registered ? ['email'] : [],
    createdAt: now().toISOString(),
    linkedAt: options.registered ? now().toISOString() : null,
  };
  const state = {
    xp: 0,
    streakDays: 0,
    lastDay: null as string | null,
    goalDay: '',
    goalCorrect: 0,
    sprintRecord: 0,
    totalCorrect: 0,
    medals: [] as MedalId[],
    fullTestsUsed: 0,
    testDate: null as string | null,
    testType: null as TestType | null,
  };
  const sessions = new Map<
    string,
    { mode: Mode; questions: Question[]; done: boolean; read: Set<string> }
  >();
  const counters = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  const stats = Object.fromEntries(
    CATEGORIES.map((c) => [c, { answered: 0, correct: 0 }]),
  ) as Record<Category, { answered: number; correct: number }>;
  let nextId = 1;

  const engagement = (): EngagementView => {
    const goalCorrect = state.goalDay === today() ? state.goalCorrect : 0;
    const level = levelOf(state.xp);
    return {
      xp: state.xp,
      level,
      streak: { days: state.streakDays, activeToday: state.lastDay === today() },
      dailyGoal: { correct: goalCorrect, target: 20, reached: goalCorrect >= 20 },
      sprintRecord: state.sprintRecord,
      totalCorrect: state.totalCorrect,
      medals: MEDALS.map(([id, title]) => ({ id, title, earned: state.medals.includes(id) })),
      sax: { headScale: Math.round((1 + 0.05 * (level.level - 1)) * 100) / 100, asleep: false },
    };
  };

  return {
    getMe: async () => ({ ...profile }),
    linkAccount: async () => {
      Object.assign(profile, {
        isAnonymous: false,
        providers: ['email'],
        linkedAt: now().toISOString(),
      });
      return { ...profile };
    },
    deleteAccount: async () => undefined,
    getEngagement: async () => engagement(),
    getEntitlements: async () => ({
      premium: !!options.premium,
      trial: false,
      premiumUntil: null,
      fullTestsLeft: Math.max(0, 1 - state.fullTestsUsed),
    }),
    getReadiness: async () => {
      if (!state.testDate)
        return { testType: state.testType, testDate: null, daysLeft: null, score: null };
      const daysLeft = Math.round((Date.parse(state.testDate) - Date.parse(today())) / 86_400_000);
      return {
        testType: state.testType,
        testDate: state.testDate,
        daysLeft,
        score: Math.min(100, Math.round(state.totalCorrect / 2)),
      };
    },
    reportClientError: async (e) => {
      reported.push(e);
    },
    getStats: async () => {
      if (!options.premium)
        throw new ApiError(403, 'back.entitlements.premium_required', 'Premium feature');
      return CATEGORIES.map((category) => ({
        category,
        answered: stats[category].answered,
        correct: stats[category].correct,
        rate: stats[category].answered
          ? Math.round((100 * stats[category].correct) / stats[category].answered)
          : null,
        trend: [],
      }));
    },
    getFocus: async () => {
      // Same rule as the back: never played first, then the lowest rate; ties keep CATEGORIES order.
      const rate = (c: Category) => (stats[c].answered ? stats[c].correct / stats[c].answered : -1);
      return {
        categories: [...CATEGORIES]
          .sort((a, b) => rate(a) - rate(b))
          .slice(0, 2)
          .map((category) => ({
            category,
            rate: stats[category].answered
              ? Math.round((100 * stats[category].correct) / stats[category].answered)
              : null,
          })),
      };
    },
    setTestDate: async ({ date, testType }) => {
      if (date !== null && date <= today())
        throw new ApiError(
          400,
          'back.progress.test_date_past',
          'The test date must be in the future',
        );
      state.testDate = date;
      if (testType) state.testType = testType;
      return { testDate: date };
    },
    startSession: async ({ mode, category }) => {
      if (mode === 'training' && !category)
        throw new ApiError(400, 'back.game.category_required', 'Training needs a category');
      if (mode === 'full_test') {
        if (state.fullTestsUsed >= 1)
          throw new ApiError(
            403,
            'back.entitlements.quota_exceeded',
            'No free full test left this week',
          );
        state.fullTestsUsed++;
      }
      const questions = Array.from({ length: SIZE[mode] }, (_, i) => {
        const c = mode === 'training' ? category! : CATEGORIES[i % CATEGORIES.length]!;
        return makeQuestion(c, counters[c]++, `q${nextId}-${i}`);
      });
      const sessionId = `fake-session-${nextId++}`;
      sessions.set(sessionId, { mode, questions, done: false, read: new Set() });
      return { sessionId, mode, questions };
    },
    completeSession: async (sessionId, { answers }) => {
      const s = sessions.get(sessionId);
      if (!s) throw new ApiError(404, 'back.game.session_not_found', 'Session not found');
      if (s.done)
        throw new ApiError(409, 'back.game.session_completed', 'Session already completed');
      s.done = true;
      const graded = answers.map((a) => {
        const q = s.questions.find((x) => x.id === a.questionId);
        return {
          q,
          correct: q !== undefined && a.choiceIndex === q.answerIndex,
          fast: a.timeMs < 8000,
        };
      });
      for (const g of graded) {
        if (!g.q) continue;
        stats[g.q.category].answered++;
        if (g.correct) stats[g.q.category].correct++;
      }
      const correct = graded.filter((g) => g.correct).length;
      const total = s.mode === 'sprint' ? answers.length : s.questions.length;
      const before = levelOf(state.xp).level;
      const answersXp = graded.reduce((x, g) => x + (g.correct ? 10 + (g.fast ? 5 : 0) : 0), 0);
      const perfect = total > 0 && correct === total ? 50 : 0;
      const goalBefore = state.goalDay === today() ? state.goalCorrect : 0;
      const goalAfter = goalBefore + correct;
      const goalBonus = goalBefore < 20 && goalAfter >= 20 ? 50 : 0;
      const isRecord = s.mode === 'sprint' && correct > state.sprintRecord;
      const gained = answersXp + perfect + goalBonus + (isRecord ? 30 : 0);
      const extended = state.lastDay !== today();
      Object.assign(state, {
        xp: state.xp + gained,
        streakDays: extended ? state.streakDays + 1 : state.streakDays,
        lastDay: today(),
        goalDay: today(),
        goalCorrect: goalAfter,
        totalCorrect: state.totalCorrect + correct,
        sprintRecord: isRecord ? correct : state.sprintRecord,
      });
      const newMedals = state.medals.includes('first_step')
        ? []
        : [{ id: 'first_step' as const, title: 'Premier pas' }];
      state.medals.push(...newMedals.map((m) => m.id));
      const level = levelOf(state.xp);
      const summary: SessionSummary = {
        sessionId,
        mode: s.mode,
        score: { correct, total, percent: total ? Math.round((100 * correct) / total) : 0 },
        byCategory: CATEGORIES.map((category) => ({
          category,
          correct: graded.filter((g) => g.correct && g.q?.category === category).length,
          total: s.questions.filter((q) => q.category === category).length,
        })).filter((c) => c.total > 0),
        reward: {
          xp: {
            answers: answersXp,
            bonuses: { perfect, record: isRecord ? 30 : 0, dailyGoal: goalBonus },
            total: gained,
          },
          level: { ...level, xp: state.xp, leveledUp: level.level > before },
          streak: { days: state.streakDays, extended, dayCovered: false },
          dailyGoal: {
            correct: goalAfter,
            target: 20,
            reached: goalAfter >= 20,
            justReached: goalBonus > 0,
          },
          sprintRecord: s.mode === 'sprint' ? { best: state.sprintRecord, isNew: isRecord } : null,
          newMedals,
        },
      };
      return summary;
    },
    readExplanation: async (sessionId, questionId) => {
      if (profile.isAnonymous)
        throw new ApiError(
          403,
          'back.identity.account_required',
          'Create an account to read explanations',
        );
      const s = sessions.get(sessionId);
      if (!s || !s.questions.some((q) => q.id === questionId))
        throw new ApiError(404, 'back.game.question_not_found', 'Question not found');
      if (s.read.has(questionId)) return { awarded: false, xp: 0 };
      s.read.add(questionId);
      state.xp += 2;
      return { awarded: true, xp: 2 };
    },
  };
}

import type { EngagementView, Entitlements, Focus, Readiness, TestType } from '@sagax/shared';
import { CATEGORY_LABELS } from '../game/index.ts';

const TEST_LABEL: Record<TestType, string> = {
  company: 'TON TEST EN ENTREPRISE',
  public_exam: 'TON CONCOURS',
  none: 'TON TEST',
};

export type HomeView = {
  streak: number;
  level: number;
  goal: {
    correct: number;
    target: number;
    reached: boolean;
    label: string;
    message: string;
  };
  /** Level and XP: thin bar under the level chip, and the blue card when no test date is set. */
  levelCard: { title: string; xpLabel: string; progress: number };
  /** Blue card countdown: only when a test date is set. */
  testCard: { label: string; countdown: string; readiness: number } | null;
  priority: string;
  sprintRecord: string;
  fullTest: { label: string; available: boolean };
};

const remaining = (n: number) => (n === 1 ? 'Plus qu’une question' : `Plus que ${n} questions`);

/** Home screen numbers, straight from the back (no game rule here). */
export function buildHome(
  e: EngagementView,
  readiness: Readiness,
  focus: Focus,
  rights: Entitlements,
): HomeView {
  const top = focus.categories[0];
  const goalShown = Math.min(e.dailyGoal.correct, e.dailyGoal.target);
  return {
    streak: e.streak.days,
    level: e.level.level,
    goal: {
      correct: goalShown,
      target: e.dailyGoal.target,
      reached: e.dailyGoal.reached,
      label: `${goalShown}/${e.dailyGoal.target}`,
      message: e.dailyGoal.reached ? 'À demain !' : remaining(e.dailyGoal.target - goalShown),
    },
    levelCard: {
      title: e.level.title,
      xpLabel: e.level.nextLevelXp ? `${e.xp}/${e.level.nextLevelXp} XP` : `${e.xp} XP`,
      progress: e.level.nextLevelXp
        ? Math.min(
            1,
            Math.max(
              0,
              (e.xp - e.level.levelStartXp) / (e.level.nextLevelXp - e.level.levelStartXp),
            ),
          )
        : 1,
    },
    testCard:
      readiness.testDate && readiness.daysLeft !== null
        ? {
            label: readiness.testType ? TEST_LABEL[readiness.testType] : 'TON TEST',
            countdown: readiness.daysLeft === 0 ? 'Jour J' : `J-${readiness.daysLeft}`,
            readiness: readiness.score ?? 0,
          }
        : null,
    priority: top
      ? `Priorité : ${CATEGORY_LABELS[top.category]}${top.rate === null ? '' : ` (${top.rate} %)`}`
      : '',
    sprintRecord: `RECORD ${e.sprintRecord}`,
    fullTest: rights.premium
      ? { label: 'ILLIMITÉ', available: true }
      : {
          label: `${rights.fullTestsLeft ?? 0} GRATUIT/SEM.`,
          available: (rights.fullTestsLeft ?? 0) > 0,
        },
  };
}

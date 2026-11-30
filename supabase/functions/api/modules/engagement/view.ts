import type { EngagementView } from '@sagax/shared';
import { addDays, daysBetween, isoWeek } from '../../core/dates.ts';
import { DAILY_GOAL, levelFor, MEDALS, type EngagementState } from './rules.ts';

const SLEEP_AFTER_DAYS = 3;

/** The streak as it stands today: still alive if it can be extended (today, or with the weekly cover). */
function currentStreak(s: EngagementState, today: string) {
  if (s.lastActiveDay === null) return { days: 0, activeToday: false };
  const gap = daysBetween(s.lastActiveDay, today);
  const alive = gap <= 1 || (gap === 2 && s.freezeWeek !== isoWeek(addDays(s.lastActiveDay, 1)));
  return { days: alive ? s.streak : 0, activeToday: gap <= 0 };
}

/** Home and progress screens: what the player has today. Pure. */
export function viewState(s: EngagementState, today: string): EngagementView {
  const { level, title, levelStartXp, nextLevelXp } = levelFor(s.xp);
  const goalCorrect = s.goalDay === today ? s.goalCorrect : 0;
  const daysAway = s.lastActiveDay === null ? 0 : daysBetween(s.lastActiveDay, today) - 1;
  return {
    xp: s.xp,
    level: { level, title, levelStartXp, nextLevelXp },
    streak: currentStreak(s, today),
    dailyGoal: { correct: goalCorrect, target: DAILY_GOAL, reached: goalCorrect >= DAILY_GOAL },
    sprintRecord: s.bestSprint,
    totalCorrect: s.totalCorrect,
    medals: MEDALS.map(({ id, title }) => ({ id, title, earned: s.medals.includes(id) })),
    sax: {
      headScale: Math.round((1 + 0.05 * (level - 1)) * 100) / 100,
      // Asleep after 3 full days without a session; the next session wakes him up.
      asleep: daysAway >= SLEEP_AFTER_DAYS,
    },
  };
}

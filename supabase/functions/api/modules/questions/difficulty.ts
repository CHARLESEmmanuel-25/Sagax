import type { Difficulty } from '@sagax/shared';

export type DifficultyState = { difficulty: Difficulty; streak: number };

export const INITIAL_DIFFICULTY: DifficultyState = { difficulty: 1, streak: 0 };

/** +1 after 3 right answers in a row, −1 after a mistake, between 1 and 3. */
export function nextDifficulty(state: DifficultyState, correct: boolean): DifficultyState {
  if (!correct) return { difficulty: Math.max(1, state.difficulty - 1) as Difficulty, streak: 0 };
  if (state.streak + 1 < 3) return { ...state, streak: state.streak + 1 };
  return { difficulty: Math.min(3, state.difficulty + 1) as Difficulty, streak: 0 };
}

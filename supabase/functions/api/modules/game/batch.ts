import {
  CATEGORIES,
  type Category,
  type Difficulty,
  type Mode,
  type Question,
} from '@sagax/shared';
import { generateQuestion, type Rng } from '../questions/index.ts';

export const SESSION_SIZE: Record<Mode, number> = {
  daily: 10,
  sprint: 30,
  full_test: 20,
  training: 10,
  placement: 6,
};

/** The placement test is asked at the middle level, whatever the player's level. */
const PLACEMENT_DIFFICULTY: Difficulty = 2;

/** Starting level after the 6-question placement test. */
export const placementDifficulty = (correct: number): Difficulty =>
  correct >= 5 ? 3 : correct >= 3 ? 2 : 1;

export type CategoryStats = Record<Category, { answered: number; correct: number }>;

export const emptyStats = (): CategoryStats =>
  Object.fromEntries(CATEGORIES.map((c) => [c, { answered: 0, correct: 0 }])) as CategoryStats;

const shuffled = <T>(rng: Rng, items: readonly T[]) =>
  items
    .map((item) => ({ item, key: rng() }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);

/**
 * Lowest success rate first; never played comes before everything. Ties keep the CATEGORIES
 * order, so what the home screen announces is what the daily session will favour.
 */
export function weakestCategories(stats: CategoryStats, n = 2): Category[] {
  const rate = (c: Category) => (stats[c].answered ? stats[c].correct / stats[c].answered : -1);
  return [...CATEGORIES].sort((a, b) => rate(a) - rate(b)).slice(0, n);
}

function categoriesFor(mode: Mode, weakest: Category[], rng: Rng, category?: Category): Category[] {
  const size = SESSION_SIZE[mode];
  const roundRobin = (pool: readonly Category[], n: number) => {
    const order = shuffled(rng, pool);
    return Array.from({ length: n }, (_, i) => order[i % order.length]!);
  };
  switch (mode) {
    case 'full_test':
      return shuffled(
        rng,
        CATEGORIES.flatMap((c) => Array<Category>(5).fill(c)),
      );
    case 'placement':
      return shuffled(rng, [...CATEGORIES, ...roundRobin(CATEGORIES, 2)]);
    case 'training':
      if (!category) throw new Error('training needs a category');
      return Array<Category>(size).fill(category);
    case 'daily':
      if (weakest.length > 0) {
        const half = Math.ceil(size / 2);
        return shuffled(rng, [
          ...roundRobin(weakest, half),
          ...roundRobin(CATEGORIES, size - half),
        ]);
      }
      return roundRobin(CATEGORIES, size);
    case 'sprint':
      return roundRobin(CATEGORIES, size);
  }
}

const MAX_TRIES = 200;

/** Never twice the same question in a session (F10). */
export function buildBatch(
  mode: Mode,
  difficulty: Difficulty,
  weakest: Category[],
  rng: Rng,
  category?: Category,
): Question[] {
  const level = mode === 'placement' ? PLACEMENT_DIFFICULTY : difficulty;
  const seen = new Set<string>();
  return categoriesFor(mode, weakest, rng, category).map((c) => {
    for (let i = 0; i < MAX_TRIES; i++) {
      const question = generateQuestion(c, level, rng);
      if (seen.has(question.prompt)) continue;
      seen.add(question.prompt);
      return question;
    }
    throw new Error(`Could not find a new ${c} question at level ${level}`);
  });
}

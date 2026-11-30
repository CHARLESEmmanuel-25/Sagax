import {
  CATEGORIES,
  type Category,
  type Difficulty,
  type Mode,
  type Question,
} from '@sagax/shared';
import { generateQuestion, type Rng } from '../questions/index.ts';

export const SESSION_SIZE: Record<Mode, number> = { daily: 10, sprint: 30, full_test: 20 };

export type CategoryStats = Record<Category, { answered: number; correct: number }>;

export const emptyStats = (): CategoryStats =>
  Object.fromEntries(CATEGORIES.map((c) => [c, { answered: 0, correct: 0 }])) as CategoryStats;

const shuffled = <T>(rng: Rng, items: readonly T[]) =>
  items
    .map((item) => ({ item, key: rng() }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);

/** Lowest success rate first; never played counts as 0 %. Ties are random. */
export function weakestCategories(stats: CategoryStats, rng: Rng, n = 2): Category[] {
  const rate = (c: Category) => (stats[c].answered ? stats[c].correct / stats[c].answered : -1);
  return shuffled(rng, CATEGORIES)
    .sort((a, b) => rate(a) - rate(b))
    .slice(0, n);
}

function categoriesFor(mode: Mode, weakest: Category[], rng: Rng): Category[] {
  const size = SESSION_SIZE[mode];
  const roundRobin = (pool: readonly Category[], n: number) => {
    const order = shuffled(rng, pool);
    return Array.from({ length: n }, (_, i) => order[i % order.length]!);
  };
  if (mode === 'full_test')
    return shuffled(
      rng,
      CATEGORIES.flatMap((c) => Array(5).fill(c)),
    );
  if (mode === 'daily' && weakest.length > 0) {
    const half = Math.ceil(size / 2);
    return shuffled(rng, [...roundRobin(weakest, half), ...roundRobin(CATEGORIES, size - half)]);
  }
  return roundRobin(CATEGORIES, size);
}

export function buildBatch(
  mode: Mode,
  difficulty: Difficulty,
  weakest: Category[],
  rng: Rng,
): Question[] {
  return categoriesFor(mode, weakest, rng).map((category) =>
    generateQuestion(category, difficulty, rng),
  );
}

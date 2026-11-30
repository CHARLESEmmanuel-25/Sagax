import type { Category, Difficulty, Question } from '@sagax/shared';
import { deduction } from './deduction.ts';
import { toChoices, type Draft } from './draft.ts';
import { numeric } from './numeric.ts';
import type { Rng } from './rng.ts';
import { sequence } from './sequence.ts';
import { verbal } from './verbal.ts';

const GENERATORS: Record<Category, (difficulty: Difficulty, rng: Rng) => Draft> = {
  sequence,
  verbal,
  numeric,
  deduction,
};

const randomId = (rng: Rng) =>
  Array.from({ length: 12 }, () => Math.floor(rng() * 16).toString(16)).join('');

/** Pure: same rng state, same question. */
export function generateQuestion(
  category: Category,
  difficulty: Difficulty,
  rng: Rng = Math.random,
): Question {
  const draft = GENERATORS[category](difficulty, rng);
  return {
    id: randomId(rng),
    category,
    difficulty,
    prompt: draft.prompt,
    ...toChoices(rng, draft),
    explanation: draft.explanation,
  };
}

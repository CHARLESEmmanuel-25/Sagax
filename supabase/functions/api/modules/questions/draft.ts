import { int, shuffle, type Rng } from './rng.ts';

/** What a category generator produces before choices are shuffled. */
export type Draft = { prompt: string; answer: string; distractors: string[]; explanation: string };

/** 4 distinct choices, the answer once, at a random position. */
export function toChoices(rng: Rng, { answer, distractors }: Draft) {
  const wrong = [...new Set(distractors)].filter((d) => d !== answer).slice(0, 3);
  if (wrong.length < 3) throw new Error(`Not enough distractors for "${answer}"`);
  const choices = shuffle(rng, [answer, ...wrong]);
  return { choices, answerIndex: choices.indexOf(answer) };
}

/** Plausible wrong numbers: the given near misses first, then small offsets. */
export function numberDistractors(rng: Rng, answer: number, nearMisses: number[]): string[] {
  const out = new Set(nearMisses.filter((n) => Number.isInteger(n) && n >= 0 && n !== answer));
  for (let spread = 1; out.size < 6; spread++) {
    const n = answer + (rng() < 0.5 ? -1 : 1) * int(rng, 1, 3 * spread);
    if (n >= 0 && n !== answer) out.add(n);
  }
  // Near misses first (they are the plausible traps), random fill after.
  return [...out].map(String);
}

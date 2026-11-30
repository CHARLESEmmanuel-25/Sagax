import type { Difficulty } from '@sagax/shared';
import { numberDistractors, type Draft } from './draft.ts';
import { int, pick, type Rng } from './rng.ts';

const draft = (
  rng: Rng,
  terms: number[],
  answer: number,
  rule: string,
  misses: number[],
): Draft => ({
  prompt: `Quel nombre vient ensuite : ${terms.join(', ')}, … ?`,
  answer: String(answer),
  distractors: numberDistractors(rng, answer, misses),
  explanation: `${rule} Le nombre suivant est ${answer}.`,
});

function arithmetic(rng: Rng): Draft {
  const step = int(rng, 2, 9);
  const start = int(rng, 1, 30);
  const shown = Array.from({ length: 4 }, (_, i) => start + i * step);
  const last = shown.at(-1)!;
  return draft(rng, shown, last + step, `On ajoute ${step} à chaque fois.`, [
    last + step + 1,
    last + step - 1,
    last + 2 * step,
    last + step + 2,
  ]);
}

function geometric(rng: Rng): Draft {
  const ratio = int(rng, 2, 3);
  const start = int(rng, 1, 5);
  const terms = Array.from({ length: 4 }, (_, i) => start * ratio ** i);
  const last = terms.at(-1)!;
  const answer = last * ratio;
  return draft(rng, terms, answer, `On multiplie par ${ratio} à chaque fois.`, [
    last + (last - terms[2]!),
    answer + ratio,
    answer - ratio,
    last * (ratio + 1),
  ]);
}

function alternating(rng: Rng): Draft {
  const a = int(rng, 2, 9);
  let b = int(rng, 2, 9);
  if (b === a) b = a + 1;
  const terms = [int(rng, 1, 20)];
  for (let i = 1; i < 5; i++) terms.push(terms[i - 1]! + (i % 2 ? a : b));
  const last = terms.at(-1)!;
  const answer = last + a; // 5 terms shown: next step is a again
  return draft(rng, terms, answer, `On ajoute alternativement ${a} puis ${b}.`, [
    last + b,
    answer + 1,
    answer - 1,
    last + a + b,
  ]);
}

function growingGaps(rng: Rng): Draft {
  const gap = int(rng, 1, 5);
  const inc = int(rng, 1, 4);
  const terms = [int(rng, 1, 15)];
  for (let i = 0; i < 4; i++) terms.push(terms[i]! + gap + i * inc);
  const last = terms.at(-1)!;
  const nextGap = gap + 4 * inc;
  const answer = last + nextGap;
  return draft(
    rng,
    terms,
    answer,
    `Les écarts augmentent de ${inc} à chaque fois : le prochain écart est ${nextGap}.`,
    [last + nextGap - inc, answer + inc, answer + 1, answer - 1],
  );
}

function fibonacciLike(rng: Rng): Draft {
  const terms = [int(rng, 1, 6), int(rng, 1, 9)];
  for (let i = 2; i < 6; i++) terms.push(terms[i - 1]! + terms[i - 2]!);
  const [x, y] = [terms.at(-2)!, terms.at(-1)!];
  const answer = x + y;
  return draft(
    rng,
    terms,
    answer,
    `Chaque nombre est la somme des deux précédents : ${x} + ${y}.`,
    [y + (y - x), answer + 1, answer - 1, y * 2],
  );
}

function multiplyThenAdd(rng: Rng): Draft {
  const add = int(rng, 1, 4);
  const terms = [int(rng, 1, 5)];
  for (let i = 1; i < 4; i++) terms.push(terms[i - 1]! * 2 + add);
  const last = terms.at(-1)!;
  const answer = last * 2 + add;
  return draft(rng, terms, answer, `On multiplie par 2 puis on ajoute ${add}.`, [
    last * 2,
    answer + add,
    last + (last - terms[2]!),
    answer - 1,
  ]);
}

const BY_LEVEL = {
  1: [arithmetic],
  2: [geometric, alternating],
  3: [growingGaps, fibonacciLike, multiplyThenAdd],
} as const;

export const sequence = (difficulty: Difficulty, rng: Rng): Draft =>
  pick(rng, BY_LEVEL[difficulty])(rng);

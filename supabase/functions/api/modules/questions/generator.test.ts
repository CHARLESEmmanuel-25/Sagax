import { describe, expect, it } from 'vitest';
import { CATEGORIES, type Difficulty } from '@sagax/shared';
import { generateQuestion, seededRng } from './index.ts';

const LEVELS: Difficulty[] = [1, 2, 3];

describe('generateQuestion', () => {
  it('10 000 generations: 4 distinct choices, exactly one right, an explanation', () => {
    const rng = seededRng(42);
    for (let i = 0; i < 10_000; i++) {
      const category = CATEGORIES[i % CATEGORIES.length]!;
      const difficulty = LEVELS[Math.floor(i / CATEGORIES.length) % 3]!;
      const q = generateQuestion(category, difficulty, rng);
      const ctx = JSON.stringify(q);

      expect(q.category, ctx).toBe(category);
      expect(q.difficulty, ctx).toBe(difficulty);
      expect(q.choices, ctx).toHaveLength(4);
      expect(new Set(q.choices).size, ctx).toBe(4);
      expect(
        q.choices.every((c) => c.trim() !== ''),
        ctx,
      ).toBe(true);
      expect(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4, ctx).toBe(
        true,
      );
      expect(q.prompt.length, ctx).toBeGreaterThan(0);
      expect(q.explanation, ctx).toContain(q.choices[q.answerIndex]!);
    }
  });

  it('is deterministic for a given seed', () => {
    const a = generateQuestion('sequence', 2, seededRng(7));
    const b = generateQuestion('sequence', 2, seededRng(7));
    expect(a).toEqual(b);
  });

  it('spreads the right answer over the 4 positions', () => {
    const rng = seededRng(1);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[generateQuestion('numeric', 1, rng).answerIndex]!++;
    for (const c of counts) expect(c).toBeGreaterThan(800);
  });

  it('gives varied questions', () => {
    const rng = seededRng(3);
    for (const category of CATEGORIES) {
      for (const level of LEVELS) {
        const prompts = new Set(
          Array.from({ length: 50 }, () => generateQuestion(category, level, rng).prompt),
        );
        expect(prompts.size, `${category} ${level}`).toBeGreaterThan(10);
      }
    }
  });
});

describe('answers are actually right', () => {
  const answer = (q: { choices: string[]; answerIndex: number }) => q.choices[q.answerIndex]!;

  it('sequence: the answer continues the rule shown in the explanation', () => {
    const rng = seededRng(11);
    for (let i = 0; i < 300; i++) {
      const q = generateQuestion('sequence', 1, rng);
      const terms = q.prompt.match(/-?\d+/g)!.map(Number);
      const step = terms[1]! - terms[0]!;
      expect(Number(answer(q))).toBe(terms.at(-1)! + step);
    }
  });

  it('numeric level 1: the answer is the result of the operation', () => {
    const rng = seededRng(12);
    for (let i = 0; i < 300; i++) {
      const q = generateQuestion('numeric', 1, rng);
      const [, a, op, b] = q.prompt.match(/(\d+) ([+−]) (\d+)/)!;
      const expected = op === '+' ? Number(a) + Number(b) : Number(a) - Number(b);
      expect(Number(answer(q))).toBe(expected);
    }
  });

  it('deduction: the answer is consistent with every statement', () => {
    const rng = seededRng(13);
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i++) {
        const q = generateQuestion('deduction', level, rng);
        // The explanation gives the full order: "Ordre d'arrivée : A, B, C, D."
        const order = q.explanation.match(/Ordre d'arrivée : ([^.]+)\./)![1]!.split(', ');
        for (const [, x, rel, y] of q.prompt.matchAll(
          /(\p{Lu}\p{Ll}+) arrive (avant|après) (\p{Lu}\p{Ll}+)/gu,
        )) {
          const before = order.indexOf(x!) < order.indexOf(y!);
          expect(rel === 'avant' ? before : !before, q.prompt).toBe(true);
        }
        const asked = Number(q.prompt.match(/en position (\d)/)?.[1] ?? 1);
        expect(answer(q)).toBe(order[asked - 1]);
      }
    }
  });
});

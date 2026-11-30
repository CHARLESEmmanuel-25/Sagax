import { describe, expect, it } from 'vitest';
import { CATEGORIES, type Category } from '@sagax/shared';
import { seededRng } from '../questions/index.ts';
import { buildBatch, SESSION_SIZE, weakestCategories, type CategoryStats } from './batch.ts';

const count = (cats: Category[], c: Category) => cats.filter((x) => x === c).length;

describe('buildBatch', () => {
  it('sizes: daily 10, sprint 30, full test 20', () => {
    expect(SESSION_SIZE).toEqual({
      daily: 10,
      sprint: 30,
      full_test: 20,
      training: 10,
      placement: 6,
    });
    for (const mode of ['daily', 'sprint', 'full_test'] as const) {
      expect(buildBatch(mode, 2, ['verbal', 'numeric'], seededRng(1))).toHaveLength(
        SESSION_SIZE[mode],
      );
    }
  });

  it('full test: 5 questions per category', () => {
    const cats = buildBatch('full_test', 1, [], seededRng(2)).map((q) => q.category);
    for (const c of CATEGORIES) expect(count(cats, c)).toBe(5);
  });

  it('daily: at least half in the 2 weakest categories', () => {
    for (let seed = 0; seed < 50; seed++) {
      const cats = buildBatch('daily', 1, ['verbal', 'deduction'], seededRng(seed)).map(
        (q) => q.category,
      );
      expect(count(cats, 'verbal') + count(cats, 'deduction')).toBeGreaterThanOrEqual(5);
    }
  });

  it('uses the given difficulty and unique ids', () => {
    const qs = buildBatch('sprint', 3, [], seededRng(3));
    expect(qs.every((q) => q.difficulty === 3)).toBe(true);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
  });

  it('sprint covers every category', () => {
    const cats = buildBatch('sprint', 1, [], seededRng(4)).map((q) => q.category);
    for (const c of CATEGORIES) expect(count(cats, c)).toBeGreaterThanOrEqual(7);
  });
});

describe('weakestCategories', () => {
  const stats = (s: Partial<CategoryStats>): CategoryStats => ({
    sequence: { answered: 0, correct: 0 },
    verbal: { answered: 0, correct: 0 },
    numeric: { answered: 0, correct: 0 },
    deduction: { answered: 0, correct: 0 },
    ...s,
  });

  it('lowest success rate first', () => {
    const s = stats({
      sequence: { answered: 10, correct: 9 },
      verbal: { answered: 10, correct: 2 },
      numeric: { answered: 10, correct: 5 },
      deduction: { answered: 10, correct: 8 },
    });
    expect(weakestCategories(s)).toEqual(['verbal', 'numeric']);
  });

  it('never played counts as weakest', () => {
    const s = stats({
      sequence: { answered: 10, correct: 1 },
      verbal: { answered: 10, correct: 1 },
      numeric: { answered: 10, correct: 1 },
    });
    expect(weakestCategories(s)[0]).toBe('deduction');
  });

  it('ties keep a fixed order, so the home preview matches the session built later', () => {
    const tied = stats({});
    expect(weakestCategories(tied)).toEqual(weakestCategories(tied));
    expect(weakestCategories(tied)).toEqual(['sequence', 'verbal']);
  });
});

describe('no duplicate question in a session (F10)', () => {
  it.each(['daily', 'sprint', 'full_test', 'training', 'placement'] as const)('%s', (mode) => {
    for (const difficulty of [1, 2, 3] as const) {
      const rng = seededRng(difficulty);
      for (let i = 0; i < 300; i++) {
        const prompts = buildBatch(mode, difficulty, ['verbal', 'numeric'], rng, 'verbal').map(
          (q) => q.prompt,
        );
        expect(new Set(prompts).size, `${mode} ${difficulty}`).toBe(prompts.length);
      }
    }
  });
});

describe('training and placement', () => {
  it('training: 10 questions of the chosen category', () => {
    const qs = buildBatch('training', 2, [], seededRng(1), 'deduction');
    expect(qs).toHaveLength(10);
    expect(qs.every((q) => q.category === 'deduction' && q.difficulty === 2)).toBe(true);
  });

  it('placement: 6 questions, one per category + 2, at the middle level', () => {
    const qs = buildBatch('placement', 1, [], seededRng(1));
    expect(qs).toHaveLength(6);
    for (const c of CATEGORIES)
      expect(
        count(
          qs.map((q) => q.category),
          c,
        ),
      ).toBeGreaterThanOrEqual(1);
    expect(qs.every((q) => q.difficulty === 2)).toBe(true);
  });
});

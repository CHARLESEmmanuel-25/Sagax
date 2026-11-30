import { describe, expect, it } from 'vitest';
import { CATEGORIES, type Category } from '@sagax/shared';
import { seededRng } from '../questions/index.ts';
import { buildBatch, SESSION_SIZE, weakestCategories, type CategoryStats } from './batch.ts';

const count = (cats: Category[], c: Category) => cats.filter((x) => x === c).length;

describe('buildBatch', () => {
  it('sizes: daily 10, sprint 30, full test 20', () => {
    expect(SESSION_SIZE).toEqual({ daily: 10, sprint: 30, full_test: 20 });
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
    expect(weakestCategories(s, seededRng(1))).toEqual(['verbal', 'numeric']);
  });

  it('never played counts as weakest', () => {
    const s = stats({
      sequence: { answered: 10, correct: 1 },
      verbal: { answered: 10, correct: 1 },
      numeric: { answered: 10, correct: 1 },
    });
    expect(weakestCategories(s, seededRng(1))[0]).toBe('deduction');
  });
});

import { describe, expect, it } from 'vitest';
import { placementDifficulty } from './batch.ts';

describe('placementDifficulty (starting level after the 6-question test)', () => {
  it.each([
    [0, 1],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 3],
    [6, 3],
  ])('%i right answers → level %i', (correct, level) => {
    expect(placementDifficulty(correct)).toBe(level);
  });
});

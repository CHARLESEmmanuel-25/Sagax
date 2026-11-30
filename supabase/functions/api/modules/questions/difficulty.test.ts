import { describe, expect, it } from 'vitest';
import { INITIAL_DIFFICULTY, nextDifficulty } from './index.ts';

const play = (answers: boolean[], start = INITIAL_DIFFICULTY) =>
  answers.reduce(nextDifficulty, start).difficulty;

describe('adaptive difficulty', () => {
  it('starts at level 1 with no streak', () => {
    expect(INITIAL_DIFFICULTY).toEqual({ difficulty: 1, streak: 0 });
  });

  it('goes up after 3 right answers in a row', () => {
    expect(play([true, true])).toBe(1);
    expect(play([true, true, true])).toBe(2);
    expect(play([true, true, true, true, true, true])).toBe(3);
  });

  it('goes down after one mistake', () => {
    expect(play([false], { difficulty: 3, streak: 2 })).toBe(2);
  });

  it('a mistake resets the streak', () => {
    expect(play([true, true, false, true, true])).toBe(1);
    expect(play([true, true, false, true, true, true])).toBe(2);
  });

  it('stays between 1 and 3', () => {
    expect(play([false, false])).toBe(1);
    expect(play(Array(30).fill(true))).toBe(3);
  });
});

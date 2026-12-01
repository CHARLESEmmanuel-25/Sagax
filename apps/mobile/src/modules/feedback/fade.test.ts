import { describe, expect, it } from 'vitest';
import { fadeSteps } from './fade.ts';

describe('fadeSteps: music fade in and out', () => {
  it('even volume steps from start to end, ending exactly on the target', () => {
    expect(fadeSteps(0, 0.4, 4)).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(fadeSteps(0.4, 0, 2)).toEqual([0.2, 0]);
  });
  it('at least one step', () => {
    expect(fadeSteps(0, 1, 0)).toEqual([1]);
  });
});

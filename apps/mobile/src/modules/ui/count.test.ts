import { describe, expect, it } from 'vitest';
import { countSchedule } from './count.ts';

describe('countSchedule: the end score counts up faster and faster', () => {
  it('one time per step, ending on the total duration', () => {
    const t = countSchedule(8, 1600);
    expect(t).toHaveLength(8);
    expect(t[7]).toBe(1600);
  });
  it('each step comes sooner than the previous one (it speeds up)', () => {
    const t = countSchedule(10, 2000);
    const gaps = t.map((v, i) => v - (t[i - 1] ?? 0));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1] ?? Infinity);
  });
  it('nothing to count: no step', () => {
    expect(countSchedule(0, 1000)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { answerEvent, planFor, tickSound } from './plan.ts';

const all = { sounds: true, haptics: true };

describe('feedback plan: what each event does', () => {
  it('tap: light vibration, no sound', () => {
    expect(planFor('tap', all)).toEqual({ haptic: 'light', sound: null, volume: 1 });
  });
  it('correct: success + ding; rebound: same but stronger', () => {
    expect(planFor('correct', all)).toMatchObject({ haptic: 'success', sound: 'ding' });
    expect(planFor('rebound', all)).toMatchObject({ haptic: 'successStrong', sound: 'rebound' });
    expect(planFor('rebound', all).volume).toBeGreaterThan(planFor('correct', all).volume);
  });
  it('combo: a higher ding at each step (3, 5, 10)', () => {
    expect(planFor('combo', all, { combo: 3 }).sound).toBe('combo1');
    expect(planFor('combo', all, { combo: 5 }).sound).toBe('combo2');
    expect(planFor('combo', all, { combo: 10 }).sound).toBe('combo3');
  });
  it('wrong: a soft warning and a funny boing, never an « error » vibration', () => {
    expect(planFor('wrong', all)).toMatchObject({ haptic: 'warning', sound: 'boing' });
  });
  it('session end, level up, medal: success + jingle', () => {
    for (const e of ['sessionEnd', 'levelUp', 'medal'] as const)
      expect(planFor(e, all)).toMatchObject({ haptic: 'success', sound: 'jingle' });
  });
  it('settings switches: no sound, no vibration', () => {
    expect(planFor('correct', { sounds: false, haptics: true })).toMatchObject({ sound: null });
    expect(planFor('correct', { sounds: true, haptics: false })).toMatchObject({ haptic: null });
  });
});

describe('answerEvent: rebound > combo step > correct', () => {
  it('picks the strongest', () => {
    expect(answerEvent({ correct: false })).toBe('wrong');
    expect(answerEvent({ correct: true, afterMistake: false, combo: 1 })).toBe('correct');
    expect(answerEvent({ correct: true, afterMistake: false, combo: 5 })).toBe('combo');
    expect(answerEvent({ correct: true, afterMistake: false, combo: 6 })).toBe('correct');
    expect(answerEvent({ correct: true, afterMistake: true, combo: 1 })).toBe('rebound');
  });
});

describe('tickSound: the score tick rises with the count', () => {
  it('tick1 at the start, tick5 at the end', () => {
    expect(tickSound(0)).toBe('tick1');
    expect(tickSound(0.5)).toBe('tick3');
    expect(tickSound(1)).toBe('tick5');
  });
});

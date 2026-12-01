import { describe, expect, it } from 'vitest';
import type { CreateSessionResponse, Question } from '@sagax/shared';
import {
  answer,
  answerFacts,
  withFinalSuccess,
  sessionXp,
  comboLabel,
  explanationAccess,
  isCorrect,
  modeRules,
  next,
  startRun,
  toCompleteRequest,
} from './run.ts';

const q = (id: string, answerIndex = 0): Question => ({
  id,
  category: 'numeric',
  difficulty: 1,
  prompt: `p${id}`,
  choices: ['a', 'b', 'c', 'd'],
  answerIndex,
  explanation: 'a, car…',
});
const session = (mode: CreateSessionResponse['mode'], n = 4): CreateSessionResponse => ({
  sessionId: 's1',
  mode,
  questions: Array.from({ length: n }, (_, i) => q(`q${i}`, i % 4)),
});

describe('isCorrect: the app compares locally with the answer sent by the back', () => {
  it('right only on the answer index', () => {
    expect(isCorrect(q('a', 2), 2)).toBe(true);
    expect(isCorrect(q('a', 2), 1)).toBe(false);
  });
});

describe('a run', () => {
  it('answers, feedback, progress and the completion request', () => {
    let run = startRun(session('daily'));
    expect(run.index).toBe(0);
    run = answer(run, 0, 4200); // q0 answer 0 → right
    expect(run.last).toEqual({ questionId: 'q0', choiceIndex: 0, correct: true, rightIndex: 0 });
    run = next(run);
    run = answer(run, 3, 9000); // q1 answer 1 → wrong
    expect(run.last).toMatchObject({ correct: false, rightIndex: 1 });
    expect(run.correct).toBe(1);
    expect(toCompleteRequest(run)).toEqual({
      answers: [
        { questionId: 'q0', choiceIndex: 0, timeMs: 4200 },
        { questionId: 'q1', choiceIndex: 3, timeMs: 9000 },
      ],
    });
  });

  it('one answer per question, and the run ends after the last one', () => {
    let run = startRun(session('daily', 2));
    run = answer(run, 0, 1);
    expect(() => answer(run, 1, 1)).toThrow();
    run = next(answer(next(run), 1, 1));
    expect(run.finished).toBe(true);
  });

  it('combo shown like the back multiplier: ×1,5 from 3, ×2 from 5, ×3 from 10, reset by a mistake', () => {
    let run = startRun(session('sprint', 12));
    const labels: string[] = [];
    for (let i = 0; i < 11; i++) {
      run = next(answer(run, i === 5 ? (i + 1) % 4 : i % 4, 1));
      labels.push(comboLabel(run.combo));
    }
    expect(labels.slice(0, 5)).toEqual([
      'SÉRIE 1',
      'SÉRIE 2',
      'SÉRIE 3 · ×1,5',
      'SÉRIE 4 · ×1,5',
      'SÉRIE 5 · ×2',
    ]);
    expect(labels[5]).toBe('SÉRIE 0');
    expect(comboLabel(10)).toBe('SÉRIE 10 · ×3');
  });
});

describe('what each mode shows (maquettes)', () => {
  it('daily and training: right/wrong and the « Oups » panel', () => {
    expect(modeRules('daily')).toMatchObject({ feedback: true, oupsPanel: true, timeLimitS: null });
    expect(modeRules('training')).toMatchObject({ feedback: true, oupsPanel: true });
  });
  it('sprint: 60 s, right/wrong but no explanation during the sprint', () => {
    expect(modeRules('sprint')).toMatchObject({ feedback: true, oupsPanel: false, timeLimitS: 60 });
  });
  it('full test: real conditions, no feedback, 15 min', () => {
    expect(modeRules('full_test')).toMatchObject({
      feedback: false,
      oupsPanel: false,
      timeLimitS: 900,
    });
  });
  it('placement: no chrono, no feedback', () => {
    expect(modeRules('placement')).toMatchObject({ feedback: false, timeLimitS: null });
  });
});

describe('explanations: blurred for anonymous players, visible once registered', () => {
  it('anonymous → blurred with an invitation', () => {
    expect(explanationAccess(true)).toEqual({
      visible: false,
      invite: 'Voir mes explications (gratuit)',
    });
  });
  it('registered → visible, and reading it earns +2 XP', () => {
    expect(explanationAccess(false)).toEqual({ visible: true, invite: null });
  });
});

describe('answerFacts: what Sax reacts to after an answer', () => {
  // session('daily') → q0 answer 0, q1 answer 1, q2 answer 2, q3 answer 3
  it('nothing before an answer', () => {
    expect(answerFacts(startRun(session('daily')), true)).toBeNull();
  });

  it('a right answer: combo, difficulty, seconds, rebound after a mistake', () => {
    let run = answer(startRun(session('daily')), 0, 4200);
    expect(answerFacts(run, true)).toEqual({
      correct: true,
      afterMistake: false,
      combo: 1,
      difficulty: 1,
      seconds: 4.2,
    });
    run = answer(next(run), 0, 3000); // q1 wrong
    run = answer(next(run), 2, 9000); // q2 right, just after a mistake
    expect(answerFacts(run, true)).toMatchObject({ correct: true, afterMistake: true, combo: 1 });
  });

  it('a wrong answer: mistakes in a row and anonymous', () => {
    let run = answer(startRun(session('daily')), 1, 1000); // q0 wrong
    expect(answerFacts(run, true)).toEqual({ correct: false, mistakesInRow: 1, anonymous: true });
    run = answer(next(run), 0, 1000); // q1 wrong
    expect(answerFacts(run, false)).toEqual({
      correct: false,
      mistakesInRow: 2,
      anonymous: false,
    });
  });
});

describe('sessionXp: XP shown live (same rule as the back)', () => {
  it('10 × difficulty, +5 under 8 s, nothing for a mistake', () => {
    let run = startRun(session('daily'));
    expect(sessionXp(run)).toBe(0);
    run = answer(run, 0, 9000); // right, difficulty 1, slow → 10
    expect(sessionXp(run)).toBe(10);
    run = answer(next(run), 0, 1000); // wrong
    run = answer(next(run), 2, 1000); // right, fast → 15
    expect(sessionXp(run)).toBe(25);
  });
});

describe('withFinalSuccess: every session ends on a success (SAX.md)', () => {
  // q0..q3: answers 0,1,2,3; difficulties 1,2,3,3
  const levels = (): CreateSessionResponse => {
    const s = session('daily');
    return {
      ...s,
      questions: s.questions.map((q, i) => ({ ...q, difficulty: ([1, 2, 3, 3] as const)[i] ?? 1 })),
    };
  };
  const playTo = (choices: number[]) => {
    let run = startRun(levels());
    choices.forEach((c, i) => {
      run = answer(run, c, 1000);
      if (i < choices.length - 1) run = next(run);
    });
    return run;
  };

  it('last answer right: nothing added', () => {
    const run = playTo([0, 1, 2, 3]);
    expect(withFinalSuccess(run)).toBe(run);
  });

  it('last answer wrong: an easier question already found is added, not sent to the back', () => {
    const run = withFinalSuccess(playTo([0, 0, 2, 0])); // q1 and q3 wrong
    expect(run.questions).toHaveLength(5);
    expect(run.questions[4]?.id).toBe('q0'); // right before, difficulty 1
    const done = answer(next(run), 0, 1000);
    expect(done.answers).toHaveLength(5);
    expect(toCompleteRequest(done).answers).toHaveLength(4);
    expect(sessionXp(done)).toBe(sessionXp(playTo([0, 0, 2, 0])));
  });

  it('not before the last question, at most 2 bonus questions, only daily and training', () => {
    expect(withFinalSuccess(playTo([0, 0]))).toEqual(playTo([0, 0]));
    let run = withFinalSuccess(playTo([1, 1, 1, 1]));
    run = withFinalSuccess(answer(next(run), 3, 1000));
    expect(run.questions).toHaveLength(6);
    run = withFinalSuccess(answer(next(run), 3, 1000));
    expect(run.questions).toHaveLength(6);
    const sprint = { ...playTo([0, 0, 2, 0]), mode: 'sprint' as const };
    expect(withFinalSuccess(sprint)).toBe(sprint);
  });
});

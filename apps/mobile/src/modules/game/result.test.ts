import { describe, expect, it } from 'vitest';
import type { CreateSessionResponse, SessionSummary } from '@sagax/shared';
import { buildResult, CATEGORY_LABELS } from './result.ts';
import { answer, next, startRun } from './run.ts';

const session: CreateSessionResponse = {
  sessionId: 's1',
  mode: 'placement',
  questions: [
    {
      id: 'q1',
      category: 'numeric',
      difficulty: 2,
      prompt: 'Un article à 80 € soldé à −25 %…',
      choices: ['60 €', '55 €', '65 €', '20 €'],
      answerIndex: 0,
      explanation: '60, car 25 % de 80 = 20.',
    },
    {
      id: 'q2',
      category: 'verbal',
      difficulty: 2,
      prompt: '« Prolixe » a pour contraire…',
      choices: ['bavard', 'concis', 'lent', 'drôle'],
      answerIndex: 1,
      explanation: 'concis.',
    },
    {
      id: 'q3',
      category: 'sequence',
      difficulty: 2,
      prompt: '3, 9, 27, 81, … ?',
      choices: ['243', '162', '324', '216'],
      answerIndex: 0,
      explanation: '×3 : 243.',
    },
  ],
};

const summary = {
  sessionId: 's1',
  mode: 'placement',
  score: { correct: 1, total: 3, percent: 33 },
  byCategory: [
    { category: 'sequence', correct: 1, total: 1 },
    { category: 'verbal', correct: 0, total: 1 },
    { category: 'numeric', correct: 0, total: 1 },
  ],
  startingLevel: 1,
} as unknown as SessionSummary;

function played() {
  let run = startRun(session);
  for (const choice of [1, 0, 0]) run = next(answer(run, choice, 1000));
  return run;
}

describe('buildResult (« Ton résultat » / correction)', () => {
  it('lists the mistakes with « Ta réponse » and the right answer', () => {
    const r = buildResult(played(), summary, false);
    expect(r.mistakes).toEqual([
      {
        questionId: 'q1',
        prompt: 'Un article à 80 € soldé à −25 %…',
        yourAnswer: '60 €'.replace('60', '55'),
        rightAnswer: '60 €',
        explanation: '60, car 25 % de 80 = 20.',
        explanationVisible: true,
      },
      {
        questionId: 'q2',
        prompt: '« Prolixe » a pour contraire…',
        yourAnswer: 'bavard',
        rightAnswer: 'concis',
        explanation: 'concis.',
        explanationVisible: true,
      },
    ]);
    expect(r.invite).toBeNull();
  });

  it('anonymous: explanations hidden (not even passed to the screen) + invitation', () => {
    const r = buildResult(played(), summary, true);
    expect(r.mistakes.every((m) => !m.explanationVisible && m.explanation === null)).toBe(true);
    expect(r.invite).toBe('Voir mes explications (gratuit)');
  });

  it('per-category % from the back summary, in the maquette order, with French labels', () => {
    const r = buildResult(played(), summary, true);
    expect(r.categories).toEqual([
      { category: 'sequence', label: 'Suites logiques', percent: 100 },
      { category: 'verbal', label: 'Raisonnement verbal', percent: 0 },
      { category: 'numeric', label: 'Calcul & numérique', percent: 0 },
    ]);
    expect(CATEGORY_LABELS.deduction).toBe('Logique & déduction');
  });

  it('unanswered questions count as mistakes without « Ta réponse »', () => {
    const run = next(answer(startRun(session), 0, 1));
    const r = buildResult(run, summary, false);
    expect(r.mistakes.map((m) => [m.questionId, m.yourAnswer])).toEqual([
      ['q2', null],
      ['q3', null],
    ]);
  });
});

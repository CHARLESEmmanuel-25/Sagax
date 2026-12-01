// Game run on the device: local right/wrong against the answer sent by the back.
// No scoring here: XP, levels and medals come from the back's summary.
import { answerXp, comboMultiplier } from '@sagax/shared';
import type { CompleteSessionRequest, CreateSessionResponse, Mode, Question } from '@sagax/shared';

export type Feedback = {
  questionId: string;
  choiceIndex: number;
  correct: boolean;
  rightIndex: number;
};

export type Run = {
  sessionId: string;
  mode: Mode;
  questions: Question[];
  index: number;
  answers: {
    questionId: string;
    choiceIndex: number;
    timeMs: number;
    correct: boolean;
    /** Bonus question to end on a success: shown, never sent to the back. */
    bonus?: boolean;
  }[];
  /** Questions from the back; any after are bonus ones (withFinalSuccess). */
  sent: number;
  /** Answer to the current question, until next(). */
  last: Feedback | null;
  correct: number;
  /** Right answers in a row (display only). */
  combo: number;
  finished: boolean;
};

export const isCorrect = (question: Question, choiceIndex: number) =>
  choiceIndex === question.answerIndex;

export const startRun = (s: CreateSessionResponse): Run => ({
  sessionId: s.sessionId,
  mode: s.mode,
  questions: s.questions,
  sent: s.questions.length,
  index: 0,
  answers: [],
  last: null,
  correct: 0,
  combo: 0,
  finished: s.questions.length === 0,
});

export const currentQuestion = (run: Run): Question | undefined => run.questions[run.index];

export function answer(run: Run, choiceIndex: number, timeMs: number): Run {
  const question = currentQuestion(run);
  if (!question || run.last || run.finished) throw new Error('No question waiting for an answer');
  const correct = isCorrect(question, choiceIndex);
  return {
    ...run,
    answers: [
      ...run.answers,
      {
        questionId: question.id,
        choiceIndex,
        timeMs,
        correct,
        ...(run.index >= run.sent ? { bonus: true } : {}),
      },
    ],
    last: { questionId: question.id, choiceIndex, correct, rightIndex: question.answerIndex },
    correct: run.correct + (correct ? 1 : 0),
    combo: correct ? run.combo + 1 : 0,
  };
}

/** What Sax reacts to after the last answer (same shape as the mascot's Answer). */
export function answerFacts(run: Run, anonymous: boolean) {
  const lastAnswer = run.answers[run.answers.length - 1];
  const question = run.questions.find((q) => q.id === lastAnswer?.questionId);
  if (!run.last || !lastAnswer || !question) return null;
  if (!lastAnswer.correct) {
    let mistakesInRow = 0;
    for (let i = run.answers.length - 1; i >= 0 && run.answers[i]?.correct === false; i--)
      mistakesInRow++;
    return { correct: false as const, mistakesInRow, anonymous };
  }
  return {
    correct: true as const,
    afterMistake: run.answers[run.answers.length - 2]?.correct === false,
    combo: run.combo,
    difficulty: question.difficulty,
    seconds: lastAnswer.timeMs / 1000,
  };
}

/** XP won so far in this session (the back's rule, for display; the summary is the reference). */
export function sessionXp(run: Run): number {
  return answerXp(
    run.answers
      .filter((a) => !a.bonus)
      .map((a) => ({
        difficulty: run.questions.find((q) => q.id === a.questionId)?.difficulty ?? 1,
        correct: a.correct,
        timeMs: a.timeMs,
      })),
  );
}

const MAX_BONUS = 2;
const FINAL_SUCCESS_MODES: readonly Mode[] = ['daily', 'training'];

/**
 * Every session ends on a success (SAX.md): when the last question was missed, one more,
 * easier question is added (one already found, lowest difficulty first). At most 2 times.
 * Call it on the answered last question, before next().
 */
export function withFinalSuccess(run: Run): Run {
  const current = currentQuestion(run);
  const last = run.answers[run.answers.length - 1];
  if (
    !FINAL_SUCCESS_MODES.includes(run.mode) ||
    !current ||
    !last ||
    last.correct ||
    run.index !== run.questions.length - 1 ||
    run.questions.length - run.sent >= MAX_BONUS
  )
    return run;
  const others = run.questions
    .slice(0, run.sent)
    .filter((q) => q.id !== current.id)
    .sort((a, b) => a.difficulty - b.difficulty);
  const found = others.filter((q) => run.answers.some((a) => a.questionId === q.id && a.correct));
  const bonus = found[0] ?? others[0];
  return bonus ? { ...run, questions: [...run.questions, bonus] } : run;
}

export function next(run: Run): Run {
  const index = run.index + 1;
  return { ...run, index, last: null, finished: index >= run.questions.length };
}

/** Time is up (sprint, full test): unanswered questions are simply not sent. */
export const finish = (run: Run): Run => ({ ...run, last: null, finished: true });

export const toCompleteRequest = (run: Run): Omit<CompleteSessionRequest, 'timezone'> => ({
  answers: run.answers
    .filter((a) => !a.bonus)
    .map(({ questionId, choiceIndex, timeMs }) => ({
      questionId,
      choiceIndex,
      timeMs,
    })),
});

/** Same thresholds as the back multiplier (×1,5 from 3, ×2 from 5, ×3 from 10), for display. */
export function comboLabel(combo: number): string {
  const m = comboMultiplier(combo);
  return m > 1 ? `SÉRIE ${combo} · ×${String(m).replace('.', ',')}` : `SÉRIE ${combo}`;
}

export type ModeRules = {
  title: string;
  /** Show right/wrong after each answer. */
  feedback: boolean;
  /** Violet « Oups » panel with the tip after a mistake. */
  oupsPanel: boolean;
  /** null = no chrono. */
  timeLimitS: number | null;
  hint: string | null;
};

export function modeRules(mode: Mode): ModeRules {
  switch (mode) {
    case 'placement':
      return {
        title: 'Test de positionnement',
        feedback: false,
        oupsPanel: false,
        timeLimitS: null,
        hint: '6 questions pour régler la difficulté de départ. Pas de chrono.',
      };
    case 'daily':
      return {
        title: 'Séance du jour',
        feedback: true,
        oupsPanel: true,
        timeLimitS: null,
        hint: null,
      };
    case 'training':
      return {
        title: 'Entraînement',
        feedback: true,
        oupsPanel: true,
        timeLimitS: null,
        hint: null,
      };
    case 'sprint':
      return {
        title: 'Sprint 60 s',
        feedback: true,
        oupsPanel: false,
        timeLimitS: 60,
        hint: "Pas d'explication pendant le sprint : la correction arrive à la fin.",
      };
    case 'full_test':
      return {
        title: 'Test complet',
        feedback: false,
        oupsPanel: false,
        timeLimitS: 15 * 60,
        hint: 'Conditions réelles : 20 questions, 15 min, correction à la fin.',
      };
  }
}

export const INVITE = 'Voir mes explications (gratuit)';

/** Explanations are blurred for anonymous players (README), visible once registered. */
export const explanationAccess = (isAnonymous: boolean) =>
  isAnonymous ? { visible: false, invite: INVITE } : { visible: true, invite: null };

import type { Category, SessionSummary } from '@sagax/shared';
import { explanationAccess, type Run } from './run.ts';

export const CATEGORY_LABELS: Record<Category, string> = {
  sequence: 'Suites logiques',
  deduction: 'Logique & déduction',
  verbal: 'Raisonnement verbal',
  numeric: 'Calcul & numérique',
};

/** Order of the maquettes. */
const ORDER: Category[] = ['sequence', 'deduction', 'verbal', 'numeric'];

export type Mistake = {
  questionId: string;
  prompt: string;
  /** null when the question was not answered (time up). */
  yourAnswer: string | null;
  rightAnswer: string;
  /** null when hidden: the screen never gets the text it must not show. */
  explanation: string | null;
  explanationVisible: boolean;
};

export type ResultView = {
  categories: { category: Category; label: string; percent: number }[];
  mistakes: Mistake[];
  invite: string | null;
};

/** « Ton résultat » and the correction: per-category % from the back, mistakes from the run. */
export function buildResult(run: Run, summary: SessionSummary, isAnonymous: boolean): ResultView {
  const access = explanationAccess(isAnonymous);
  const byQuestion = new Map(run.answers.map((a) => [a.questionId, a]));
  const mistakes = run.questions.flatMap((q): Mistake[] => {
    const a = byQuestion.get(q.id);
    if (a?.correct) return [];
    return [
      {
        questionId: q.id,
        prompt: q.prompt,
        yourAnswer: a ? (q.choices[a.choiceIndex] ?? null) : null,
        rightAnswer: q.choices[q.answerIndex] ?? '',
        explanation: access.visible ? q.explanation : null,
        explanationVisible: access.visible,
      },
    ];
  });
  const categories = ORDER.flatMap((category) => {
    const c = summary.byCategory.find((x) => x.category === category);
    if (!c || c.total === 0) return [];
    return [
      {
        category,
        label: CATEGORY_LABELS[category],
        percent: Math.round((100 * c.correct) / c.total),
      },
    ];
  });
  return { categories, mistakes, invite: access.invite };
}

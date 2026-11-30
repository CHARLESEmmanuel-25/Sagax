// Types of the API contract shared by the app and the back. Types only.

export type HealthResponse = {
  status: 'ok';
};

export const CATEGORIES = ['sequence', 'verbal', 'numeric', 'deduction'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Difficulty = 1 | 2 | 3;

export type Question = {
  id: string;
  category: Category;
  difficulty: Difficulty;
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
};

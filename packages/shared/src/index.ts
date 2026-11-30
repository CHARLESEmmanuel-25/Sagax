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

export type Provider = 'apple' | 'google' | 'email';

/** GET /api/me, POST /api/me/link */
export type Profile = {
  userId: string;
  isAnonymous: boolean;
  providers: Provider[];
  createdAt: string;
  linkedAt: string | null;
};

import type { Mode, Question } from '@sagax/shared';
import type { EventBus } from '../../core/events.ts';
import type { DifficultyState, Rng } from '../questions/index.ts';
import type { Tracer } from '../tracer/index.ts';
import type { CategoryStats } from './batch.ts';

export type PlayerState = { difficulty: DifficultyState; stats: CategoryStats };

export type StoredSession = {
  id: string;
  userId: string;
  mode: Mode;
  questions: Question[];
  createdAt: string;
  completedAt: string | null;
  /** Questions whose explanation was read (+2 XP once each). */
  explanationsRead: string[];
};

export interface GameStore {
  getPlayer(userId: string): Promise<PlayerState | null>;
  savePlayer(userId: string, player: PlayerState): Promise<void>;
  getSession(sessionId: string): Promise<StoredSession | null>;
  saveSession(session: StoredSession): Promise<void>;
}

export type GameContext = {
  store: GameStore;
  bus: EventBus;
  tracer: Tracer;
  rng: Rng;
  now: () => Date;
  newId: () => string;
};

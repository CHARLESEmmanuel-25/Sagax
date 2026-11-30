// Test double for the game store. Not exported from index.ts.
import type { GameStore, PlayerState, StoredSession } from './types.ts';

export function createMemoryGameStore(): GameStore {
  const players = new Map<string, PlayerState>();
  const sessions = new Map<string, StoredSession>();
  return {
    getPlayer: async (userId) => structuredClone(players.get(userId) ?? null),
    savePlayer: async (userId, player) => void players.set(userId, structuredClone(player)),
    getSession: async (id) => structuredClone(sessions.get(id) ?? null),
    saveSession: async (session) => void sessions.set(session.id, structuredClone(session)),
  };
}

import { describe, expect, it } from 'vitest';
import { createEventBus, type AppEvent } from '../../core/events.ts';
import { createMemoryTracer } from '../tracer/index.ts';
import { createEngagement } from './index.ts';
import { createMemoryEngagementStore } from './testing.ts';

const completed = (sessionId: string, correct: number): AppEvent => ({
  type: 'session.completed',
  userId: 'u1',
  sessionId,
  mode: 'daily',
  completedAt: '2026-12-01T09:00:00.000Z',
  timezone: 'Europe/Paris',
  total: correct,
  categoryTotals: {},
  answers: Array.from({ length: correct }, () => ({
    category: 'numeric' as const,
    difficulty: 1 as const,
    correct: true,
    timeMs: 10_000,
  })),
});

describe('engagement on session.completed', () => {
  it('updates the player state, stores the reward and tracks the event', async () => {
    const store = createMemoryEngagementStore();
    const engagement = createEngagement(store);
    const { tracer, records } = createMemoryTracer();
    const bus = createEventBus();
    engagement.subscribe(bus, tracer);

    await bus.publish(completed('s1', 1));
    await bus.publish(completed('s2', 1));

    const first = await engagement.getReward('u1', 's1');
    expect(first?.xp.total).toBe(60);
    expect(first?.newMedals.map((m) => m.id)).toContain('first_step');
    expect((await engagement.getReward('u1', 's2'))?.level.xp).toBe(120);
    expect(await engagement.getReward('u2', 's1')).toBeNull();
    expect(records).toContainEqual(
      expect.objectContaining({
        kind: 'track',
        event: 'session_completed',
        attrs: { mode: 'daily', xp: 60 },
      }),
    );
  });
});

describe('engagement on explanation.read', () => {
  it('+2 XP', async () => {
    const store = createMemoryEngagementStore();
    const engagement = createEngagement(store);
    const bus = createEventBus();
    engagement.subscribe(bus, createMemoryTracer().tracer);

    await bus.publish({
      type: 'explanation.read',
      userId: 'u1',
      sessionId: 's1',
      questionId: 'q1',
    });
    await bus.publish({
      type: 'explanation.read',
      userId: 'u1',
      sessionId: 's1',
      questionId: 'q2',
    });

    expect(
      (await engagement.getView('u1', 'Europe/Paris', new Date('2026-12-01T09:00:00Z'))).xp,
    ).toBe(4);
  });
});

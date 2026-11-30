import { describe, expect, it } from 'vitest';
import { createEventBus } from './events.ts';
import { createMemoryTracer } from '../modules/tracer/index.ts';

describe('event bus', () => {
  it('delivers events synchronously to every subscriber, in order', () => {
    const bus = createEventBus();
    const seen: string[] = [];
    bus.subscribe('session.completed', (e) => seen.push(`a:${e.sessionId}`));
    bus.subscribe('session.completed', (e) => seen.push(`b:${e.sessionId}`));

    bus.publish({ type: 'session.completed', sessionId: 's1' });

    expect(seen).toEqual(['a:s1', 'b:s1']);
  });

  it('ignores events nobody listens to', () => {
    expect(() =>
      createEventBus().publish({ type: 'session.completed', sessionId: 's1' }),
    ).not.toThrow();
  });

  it('traces each handler with a span when a tracer is given', () => {
    const { tracer, records } = createMemoryTracer();
    const bus = createEventBus(tracer);
    bus.subscribe('session.completed', () => undefined);

    bus.publish({ type: 'session.completed', sessionId: 's1' });

    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'span', name: 'event:session.completed', ok: true }),
    );
  });

  it('propagates a handler failure to the publisher', () => {
    const bus = createEventBus();
    bus.subscribe('session.completed', () => {
      throw new Error('boom');
    });
    expect(() => bus.publish({ type: 'session.completed', sessionId: 's1' })).toThrow('boom');
  });
});

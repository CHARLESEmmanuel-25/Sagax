import { describe, expect, it } from 'vitest';
import { createEventBus, type AppEvent } from './events.ts';
import { createMemoryTracer } from '../modules/tracer/index.ts';

const event: AppEvent = { type: 'identity.deleted', userId: 'u1' };

describe('event bus', () => {
  it('delivers events to every subscriber, in order, within the request', async () => {
    const bus = createEventBus();
    const seen: string[] = [];
    bus.subscribe('identity.deleted', async (e) => {
      await Promise.resolve();
      seen.push(`a:${e.userId}`);
    });
    bus.subscribe('identity.deleted', (e) => void seen.push(`b:${e.userId}`));

    await bus.publish(event);

    expect(seen).toEqual(['a:u1', 'b:u1']);
  });

  it('ignores events nobody listens to', async () => {
    await expect(createEventBus().publish(event)).resolves.toBeUndefined();
  });

  it('traces each handler with a span when a tracer is given', async () => {
    const { tracer, records } = createMemoryTracer();
    const bus = createEventBus(tracer);
    bus.subscribe('identity.deleted', () => undefined);

    await bus.publish(event);

    expect(records).toContainEqual(
      expect.objectContaining({ kind: 'span', name: 'event:identity.deleted', ok: true }),
    );
  });

  it('propagates a handler failure to the publisher', async () => {
    const bus = createEventBus();
    bus.subscribe('identity.deleted', async () => {
      throw new Error('boom');
    });
    await expect(bus.publish(event)).rejects.toThrow('boom');
  });
});

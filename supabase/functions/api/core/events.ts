// Synchronous in-memory event bus, created for each request. No external queue.
import type { Provider } from '@sagax/shared';

export type AppEvent =
  | { type: 'session.completed'; sessionId: string }
  | { type: 'identity.linked'; userId: string; provider: Provider }
  | { type: 'identity.deleted'; userId: string };

type Handler<K extends AppEvent['type']> = (event: Extract<AppEvent, { type: K }>) => void;

type SpanFn = { span<T>(name: string, attrs: Record<string, unknown>, fn: () => T): T };

export type EventBus = {
  subscribe<K extends AppEvent['type']>(type: K, handler: Handler<K>): void;
  publish(event: AppEvent): void;
};

export function createEventBus(tracer?: SpanFn): EventBus {
  const handlers = new Map<string, ((event: AppEvent) => void)[]>();
  return {
    subscribe(type, handler) {
      handlers.set(type, [...(handlers.get(type) ?? []), handler as (event: AppEvent) => void]);
    },
    publish(event) {
      for (const handler of handlers.get(event.type) ?? []) {
        if (tracer) tracer.span(`event:${event.type}`, {}, () => handler(event));
        else handler(event);
      }
    },
  };
}

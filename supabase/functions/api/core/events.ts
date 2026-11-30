// In-memory event bus, created for each request. Handlers run one after the other and the
// publisher awaits them (they may touch the database). No external queue.
import type { Category, Difficulty, Mode, Provider } from '@sagax/shared';

export type AppEvent =
  | {
      type: 'session.completed';
      userId: string;
      sessionId: string;
      mode: Mode;
      completedAt: string;
      timezone: string;
      /** Number of questions in the session (sprint: answered ones). */
      total: number;
      /** Questions per category in the session (sprint: answered ones). */
      categoryTotals: Partial<Record<Category, number>>;
      answers: { category: Category; difficulty: Difficulty; correct: boolean; timeMs: number }[];
    }
  | { type: 'explanation.read'; userId: string; sessionId: string; questionId: string }
  | { type: 'identity.linked'; userId: string; provider: Provider }
  | { type: 'identity.deleted'; userId: string };

type Handler<K extends AppEvent['type']> = (
  event: Extract<AppEvent, { type: K }>,
) => void | Promise<void>;

type SpanFn = { span<T>(name: string, attrs: Record<string, unknown>, fn: () => T): T };

export type EventBus = {
  subscribe<K extends AppEvent['type']>(type: K, handler: Handler<K>): void;
  publish(event: AppEvent): Promise<void>;
};

export function createEventBus(tracer?: SpanFn): EventBus {
  const handlers = new Map<string, ((event: AppEvent) => void | Promise<void>)[]>();
  return {
    subscribe(type, handler) {
      handlers.set(type, [...(handlers.get(type) ?? []), handler as (event: AppEvent) => void]);
    },
    async publish(event) {
      for (const handler of handlers.get(event.type) ?? []) {
        if (tracer) await tracer.span(`event:${event.type}`, {}, () => handler(event));
        else await handler(event);
      }
    },
  };
}

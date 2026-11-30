import { createTracer, type TraceAdapter, type TraceRecord, type TracerOptions } from './tracer.ts';

/** Development: one JSON line per record in the Metro console. */
export const createConsoleAdapter = (
  write: (line: string) => void = (line) => console.log(line),
): TraceAdapter => ({ emit: (record) => write(JSON.stringify(record)) });

/** Production for now: nothing leaves the device (no external tool yet). */
export const noopAdapter: TraceAdapter = { emit: () => undefined };

export function createMemoryAdapter(): TraceAdapter & { records: TraceRecord[] } {
  const records: TraceRecord[] = [];
  return { records, emit: (record) => records.push(record) };
}

/** For tests: everything kept in memory. */
export function createMemoryTracer(options: Partial<TracerOptions> = {}) {
  const memory = createMemoryAdapter();
  const adapter = options.adapter ?? memory;
  return {
    tracer: createTracer({ minLevel: 'debug', ...options, adapter }),
    records: memory.records,
  };
}

/** The app's tracer: console in development, silent in production. */
export function createAppTracer(isDev: boolean) {
  return createTracer({
    adapter: isDev ? createConsoleAdapter() : noopAdapter,
    minLevel: isDev ? 'debug' : 'info',
  });
}

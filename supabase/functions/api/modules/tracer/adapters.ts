import { createTracer, type TraceAdapter, type TraceRecord, type TracerOptions } from './tracer.ts';

/** MVP: one JSON line per record on stdout (visible in Supabase logs). */
export const createConsoleAdapter = (
  write: (line: string) => void = (line) => console.log(line),
): TraceAdapter => ({ emit: (record) => write(JSON.stringify(record)) });

/** For tests: keeps every record in memory. */
export function createMemoryAdapter(): TraceAdapter & { records: TraceRecord[] } {
  const records: TraceRecord[] = [];
  return { records, emit: (record) => records.push(record) };
}

export function createMemoryTracer(options: Omit<TracerOptions, 'adapter'> = {}) {
  const adapter = createMemoryAdapter();
  return {
    tracer: createTracer({ minLevel: 'debug', ...options, adapter }),
    records: adapter.records,
  };
}

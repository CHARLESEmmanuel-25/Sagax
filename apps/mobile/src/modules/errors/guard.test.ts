/// <reference types="node" />
// CLAUDE.md « Erreurs »: every front error goes through errors.capture. No console.* and no
// silent catch anywhere else (the funnel itself, the log sink and the api parser excepted).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(import.meta.dirname, '..', '..');
const ALLOWED = [
  'modules/errors/', // the funnel: a failed report is kept, never re-captured
  'modules/tracer/adapters.ts', // the log sink (console in development)
  'modules/api/http.ts', // an unreadable answer becomes ApiError front.api.bad_response
];
const SILENT = [/console\.\w+\(/, /catch\s*\{/, /\.catch\(\(\)\s*=>/, /catch\s*\(\w*\)\s*\{\s*\}/];

describe('error funnel guard', () => {
  it('no console.* nor silent catch outside the funnel', () => {
    const files = (readdirSync(src, { recursive: true }) as string[]).filter(
      (f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts') && !ALLOWED.some((a) => f.startsWith(a)),
    );
    const offenders = files.flatMap((f) =>
      readFileSync(join(src, f), 'utf8')
        .split('\n')
        .map((line, i) => ({ f, i: i + 1, line }))
        .filter(({ line }) => SILENT.some((re) => re.test(line)))
        .map(({ f, i, line }) => `${f}:${i} ${line.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
});

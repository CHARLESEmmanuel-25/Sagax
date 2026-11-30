import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/** Reads .env (never committed). No dependency for 10 lines of parsing. */
function dotenv(path: string): Record<string, string> {
  try {
    return Object.fromEntries(
      readFileSync(path, 'utf8')
        .split('\n')
        .filter((line) => /^[A-Z_]+=/.test(line))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    );
  } catch {
    return {};
  }
}

export default defineConfig({
  test: {
    include: ['supabase/functions/**/*.integration.test.ts'],
    env: dotenv('.env'),
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});

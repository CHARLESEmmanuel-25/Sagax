import { readFileSync } from 'node:fs';

/** Reads .env (never committed) for the tests that hit sagax-dev. No dependency for 10 lines. */
export function dotenv(path = '.env'): Record<string, string> {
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

export const remoteTest = {
  env: dotenv(),
  testTimeout: 30_000,
  hookTimeout: 30_000,
  fileParallelism: false,
};

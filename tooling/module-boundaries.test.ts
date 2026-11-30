import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function lint(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse-error');
}

const gameFile = 'supabase/functions/api/modules/game/service.ts';

describe('module boundaries', () => {
  it('allows importing the public API of another module', async () => {
    expect(await lint(gameFile, "export * from '../engagement/index.ts';\n")).toEqual([]);
  });

  it('allows importing inside the same module', async () => {
    expect(await lint(gameFile, "export * from './sessions.ts';\n")).toEqual([]);
  });

  it('forbids importing the inside of another module', async () => {
    expect(await lint(gameFile, "export * from '../engagement/xp.ts';\n")).toEqual([
      'no-restricted-imports',
    ]);
  });

  it('forbids it from a nested file too', async () => {
    const nested = 'supabase/functions/api/modules/game/sub/a.ts';
    expect(await lint(nested, "export * from '../../engagement/xp.ts';\n")).toEqual([
      'no-restricted-imports',
    ]);
  });

  it('forbids deep imports of the shared package', async () => {
    expect(await lint(gameFile, "export * from '@sagax/shared/src/index.ts';\n")).toEqual([
      'no-restricted-imports',
    ]);
  });
});

describe('front module boundaries (apps/mobile)', () => {
  const game = 'apps/mobile/src/modules/game/session.ts';
  const screen = 'apps/mobile/src/app/index.tsx';

  it('allows a module public API, forbids its inside', async () => {
    expect(await lint(game, "export * from '../api/index.ts';\n")).toEqual([]);
    expect(await lint(game, "export * from './local.ts';\n")).toEqual([]);
    expect(await lint(game, "export * from '../api/http.ts';\n")).toEqual([
      'no-restricted-imports',
    ]);
  });

  it('screens use modules through index.ts only', async () => {
    expect(await lint(screen, "export * from '../modules/ui/index.ts';\n")).toEqual([]);
    expect(await lint(screen, "export * from '../modules/ui/theme.ts';\n")).toEqual([
      'no-restricted-imports',
    ]);
  });
});

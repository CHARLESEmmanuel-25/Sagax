import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = 'supabase/migrations';
const MODULES = ['identity', 'game', 'engagement', 'progress', 'entitlements', 'questions'];
const files = readdirSync(DIR).filter((f) => f.endsWith('.sql'));

describe('migrations', () => {
  it('exist', () => expect(files.length).toBeGreaterThan(0));

  it.each(files)('%s: tables are prefixed by their module and have RLS enabled', (file) => {
    const sql = readFileSync(`${DIR}/${file}`, 'utf8').toLowerCase();
    const tables = [...sql.matchAll(/create table (?:if not exists )?(?:public\.)?(\w+)/g)].map(
      (m) => m[1]!,
    );
    for (const table of tables) {
      expect(
        MODULES.some((m) => table.startsWith(`${m}_`)),
        table,
      ).toBe(true);
      expect(sql, table).toMatch(
        new RegExp(`alter table (public\\.)?${table} enable row level security`),
      );
    }
  });
});

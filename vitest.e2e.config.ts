import { defineConfig } from 'vitest/config';
import { remoteTest } from './vitest.env.ts';

export default defineConfig({
  test: { include: ['supabase/functions/**/*.e2e.test.ts'], ...remoteTest },
});

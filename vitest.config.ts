import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/**/*.test.ts',
      'supabase/functions/**/*.test.ts',
      'apps/mobile/src/**/*.test.ts',
      'tooling/**/*.test.ts',
    ],
    // Tests that hit sagax-dev: npm run test:integration, npm run test:e2e
    exclude: ['**/node_modules/**', '**/*.integration.test.ts', '**/*.e2e.test.ts'],
  },
});

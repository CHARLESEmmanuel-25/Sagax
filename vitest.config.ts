import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/*.test.ts', 'supabase/functions/**/*.test.ts', 'tooling/**/*.test.ts'],
    // Integration tests hit the sagax-dev project: npm run test:integration
    exclude: ['**/node_modules/**', '**/*.integration.test.ts'],
  },
});

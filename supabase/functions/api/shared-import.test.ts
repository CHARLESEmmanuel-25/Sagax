import { describe, expectTypeOf, it } from 'vitest';
import type { HealthResponse } from '@sagax/shared';

describe('@sagax/shared from the function', () => {
  it('resolves the shared contract types', () => {
    expectTypeOf<HealthResponse>().toEqualTypeOf<{ status: 'ok' }>();
  });
});

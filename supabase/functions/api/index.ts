import type { HealthResponse } from '@sagax/shared';

const health: HealthResponse = { status: 'ok' };

Deno.serve(() => Response.json(health));

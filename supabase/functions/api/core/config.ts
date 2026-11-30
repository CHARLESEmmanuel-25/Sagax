import { AppError } from './errors.ts';

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

export type Config = {
  logLevel: (typeof LOG_LEVELS)[number];
  supabaseUrl: string;
  serviceRoleKey: string;
  /** Exact Authorization header RevenueCat sends; webhook refused when unset. */
  revenueCatWebhookAuth?: string;
};

export function loadConfig(env: (key: string) => string | undefined): Config {
  const required = (key: string) => {
    const value = env(key);
    if (!value) throw new AppError('invalid_config', `${key} is required`);
    return value;
  };
  const logLevel = env('LOG_LEVEL') ?? 'info';
  if (!LOG_LEVELS.includes(logLevel as Config['logLevel'])) {
    throw new AppError('invalid_config', `LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`);
  }
  return {
    logLevel: logLevel as Config['logLevel'],
    // Both are injected automatically by Supabase in Edge Functions.
    supabaseUrl: required('SUPABASE_URL'),
    serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY'),
    ...(env('REVENUECAT_WEBHOOK_AUTH')
      ? { revenueCatWebhookAuth: env('REVENUECAT_WEBHOOK_AUTH')! }
      : {}),
  };
}

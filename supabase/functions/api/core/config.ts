import { CodedError } from './errors.ts';

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

export type Config = {
  logLevel: (typeof LOG_LEVELS)[number];
  supabaseUrl: string;
  serviceRoleKey: string;
  /** Exact Authorization header RevenueCat sends; webhook refused when unset. */
  revenueCatWebhookAuth?: string;
  /** Shown in every AppError (e.g. the deployed git sha). */
  appVersion?: string;
};

export function loadConfig(env: (key: string) => string | undefined): Config {
  const required = (key: string) => {
    const value = env(key);
    if (!value) throw new CodedError('back.core.invalid_config', `${key} is required`);
    return value;
  };
  const logLevel = env('LOG_LEVEL') ?? 'info';
  if (!LOG_LEVELS.includes(logLevel as Config['logLevel'])) {
    throw new CodedError(
      'back.core.invalid_config',
      `LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`,
    );
  }
  return {
    logLevel: logLevel as Config['logLevel'],
    // Both are injected automatically by Supabase in Edge Functions.
    supabaseUrl: required('SUPABASE_URL'),
    serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY'),
    ...(env('APP_VERSION') ? { appVersion: env('APP_VERSION')! } : {}),
    ...(env('REVENUECAT_WEBHOOK_AUTH')
      ? { revenueCatWebhookAuth: env('REVENUECAT_WEBHOOK_AUTH')! }
      : {}),
  };
}

import { AppError } from './errors.ts';

const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

export type Config = { logLevel: (typeof LOG_LEVELS)[number] };

export function loadConfig(env: (key: string) => string | undefined): Config {
  const logLevel = env('LOG_LEVEL') ?? 'info';
  if (!LOG_LEVELS.includes(logLevel as Config['logLevel'])) {
    throw new AppError('invalid_config', `LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}`);
  }
  return { logLevel: logLevel as Config['logLevel'] };
}

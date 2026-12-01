// Composition root: builds tracer, auth and api from the EXPO_PUBLIC_* configuration.
import { selectApi, type SagaxApi } from './modules/api/index.ts';
import {
  createAuth,
  createChunkedStorage,
  createFakeAuthClient,
  createSupabaseAuth,
  type Auth,
  type KeyValueStore,
} from './modules/auth/index.ts';
import { createDailyTasks, type DailyTasks } from './modules/engagement/index.ts';
import {
  createSettings,
  type SettingsService,
  type SettingsStore,
} from './modules/settings/index.ts';
import { errors } from './modules/errors/index.ts';
import type { Tracer } from './modules/tracer/index.ts';

export type AppConfig = {
  apiMode?: string | undefined;
  apiUrl?: string | undefined;
  supabaseUrl?: string | undefined;
  supabaseKey?: string | undefined;
};

/** Expo inlines EXPO_PUBLIC_* only when read literally like this. */
export const configFromEnv = (): AppConfig => ({
  apiMode: process.env.EXPO_PUBLIC_API_MODE,
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_KEY,
});

export type Services = {
  mode: 'fake' | 'http';
  tracer: Tracer;
  auth: Auth;
  api: SagaxApi;
  /** Music, sounds, vibrations, kept on the phone. */
  settings: SettingsService;
  /** Home tasks ticked once played today (kept on the phone). */
  tasks: DailyTasks;
  /** Supabase token refresh follows the app state (no-op in fake mode). */
  setForeground(active: boolean): void;
};

export function createServices(
  config: AppConfig,
  deps: {
    tracer: Tracer;
    secureStore: KeyValueStore;
    settingsStore: SettingsStore;
    timezone: () => string;
    /** Local day, YYYY-MM-DD. */
    today: () => string;
  },
): Services {
  const { tracer } = deps;
  let authClient = createFakeAuthClient();
  let setForeground: (active: boolean) => void = () => undefined;

  if ((config.apiMode || 'fake') === 'http') {
    if (!config.supabaseUrl || !config.supabaseKey) {
      throw new Error(
        'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY are required when EXPO_PUBLIC_API_MODE=http',
      );
    }
    const supabase = createSupabaseAuth(
      config.supabaseUrl,
      config.supabaseKey,
      createChunkedStorage(deps.secureStore),
    );
    authClient = supabase.client;
    setForeground = supabase.setForeground;
  }

  const auth = createAuth(authClient, tracer);
  const { kind, api } = selectApi(
    { mode: config.apiMode, url: config.apiUrl },
    {
      getToken: auth.getToken,
      timezone: deps.timezone,
      tracer,
      // Every failed call goes to the error funnel, with its request id.
      onFailure: (err) => errors.capture(err),
    },
  );
  // Reports reach the back once a player exists; until then they wait in the funnel.
  errors.connect(async (e) => {
    if (!(await auth.getToken())) throw new Error('No player yet');
    await api.reportClientError(e);
  });
  const settings = createSettings(deps.settingsStore);
  const tasks = createDailyTasks(deps.settingsStore, deps.today);
  return { mode: kind, tracer, auth, api, settings, tasks, setForeground };
}

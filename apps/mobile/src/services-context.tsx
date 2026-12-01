import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, type ReactNode } from 'react';
import { errors, installGlobalHandlers } from './modules/errors/index.ts';
import { createAppTracer } from './modules/tracer/index.ts';
import { configFromEnv, createServices, type Services } from './services.ts';

const tracer = createAppTracer(__DEV__);

// The error funnel first, so even a crash while starting is captured.
errors.configure({
  appVersion: Constants.expoConfig?.version ?? 'dev',
  dev: __DEV__,
  log: (e) => tracer.log('warn', `${e.code}: ${e.message}`, { ...e }),
});
installGlobalHandlers(errors);

/** Built once for the app's lifetime. */
export const services: Services = createServices(configFromEnv(), {
  tracer,
  secureStore: SecureStore,
  settingsStore: AsyncStorage,
  timezone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
  // en-CA formats the local date as YYYY-MM-DD.
  today: () => new Date().toLocaleDateString('en-CA'),
});

const ServicesContext = createContext<Services>(services);

export function ServicesProvider({ children }: { children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export const useServices = () => useContext(ServicesContext);

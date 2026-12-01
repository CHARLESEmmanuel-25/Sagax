import { Stack, router, usePathname, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { errors } from '../modules/errors/index.ts';
import { feedback } from '../modules/feedback/index.ts';
import { Sax } from '../modules/mascot/index.ts';
import { Loading, Problem, colors, spacing, useAppFonts } from '../modules/ui/index.ts';
import { services, ServicesProvider } from '../services-context.tsx';

type Status = 'starting' | 'ready' | 'failed';

/** Screens played start to finish: no swipe back (the close cross asks first). */
const NO_GESTURE = { gestureEnabled: false } as const;

/** A screen crashed while rendering: captured once, Sax « oups », two ways out. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const screen = usePathname();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    errors.capture(error, { code: 'front.app.render', screen });
  }, [error, screen]);
  return (
    <Problem
      title="Oups, Sax s’est pris les pattes dans le tapis."
      text="Ce n’est pas toi, c’est l’app. On réessaie ?"
      onPress={() => void retry()}
      secondary={{
        label: 'Retour à l’accueil',
        onPress: () => {
          router.replace('/home');
          void retry();
        },
      }}
    />
  );
}

/** First launch: anonymous Supabase profile before any screen talks to the back. */
export default function RootLayout() {
  const [status, setStatus] = useState<Status>('starting');
  const fontsLoaded = useAppFonts();

  const start = useCallback(() => {
    setStatus('starting');
    services.auth.ready().then(
      () => setStatus('ready'),
      () => setStatus('failed'),
    );
  }, []);

  useEffect(() => {
    // Réglages (music, sounds, vibrations) drive the feedback from the first screen.
    services.settings
      .load()
      .then(feedback.configure, (e: unknown) =>
        errors.capture(e, { code: 'front.storage.read_failed' }),
      );
    start();
    const sub = AppState.addEventListener('change', (s) => services.setForeground(s === 'active'));
    return () => sub.remove();
  }, [start]);

  let content;
  if (!fontsLoaded) {
    // No text before the fonts are there: Sax alone.
    content = (
      <View style={styles.center}>
        <Sax mood="thinking" size={120} />
        <ActivityIndicator color={colors.bleu} />
      </View>
    );
  } else if (status === 'failed') {
    content = (
      <Problem
        title="Oups, pas de réseau."
        text="Même les renards ont besoin de Wi-Fi."
        onPress={start}
      />
    );
  } else if (status === 'starting') {
    content = <Loading text="Sax se réveille…" />;
  } else {
    content = (
      <Stack
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
          contentStyle: { backgroundColor: colors.fond },
        }}
      >
        <Stack.Screen name="index" options={NO_GESTURE} />
        <Stack.Screen name="(tabs)" options={NO_GESTURE} />
        <Stack.Screen name="session/[mode]" options={NO_GESTURE} />
        <Stack.Screen name="result" options={NO_GESTURE} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
      </Stack>
    );
  }

  return (
    <ServicesProvider>
      <StatusBar style="dark" />
      {content}
    </ServicesProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing(4),
    backgroundColor: colors.fond,
  },
});

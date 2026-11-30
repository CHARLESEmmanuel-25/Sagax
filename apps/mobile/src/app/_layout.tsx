import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, useAppFonts } from '../modules/ui/index.ts';
import { services, ServicesProvider } from '../services-context.tsx';

type Status = 'starting' | 'ready' | 'failed';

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
    start();
    const sub = AppState.addEventListener('change', (s) => services.setForeground(s === 'active'));
    return () => sub.remove();
  }, [start]);

  return (
    <ServicesProvider>
      <StatusBar style="dark" />
      {status === 'ready' && fontsLoaded ? (
        <Stack screenOptions={{ headerShown: false }} />
      ) : (
        <View style={styles.center}>
          {status !== 'failed' ? (
            <>
              <ActivityIndicator color={colors.blue} />
              <Text style={styles.text}>Sax se réveille…</Text>
            </>
          ) : (
            <>
              <Text style={styles.title}>Oups, pas de réseau.</Text>
              <Text style={styles.text}>Même les renards ont besoin de Wi-Fi.</Text>
              <Pressable style={styles.button} onPress={start} accessibilityRole="button">
                <Text style={styles.buttonText}>Réessayer</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
    </ServicesProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing(3),
    backgroundColor: colors.background,
    padding: spacing(6),
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink },
  text: { fontSize: 16, color: colors.muted, textAlign: 'center' },
  button: {
    backgroundColor: colors.blue,
    paddingVertical: spacing(3),
    paddingHorizontal: spacing(8),
    borderRadius: 14,
  },
  buttonText: { color: colors.surface, fontSize: 16, fontWeight: '700' },
});

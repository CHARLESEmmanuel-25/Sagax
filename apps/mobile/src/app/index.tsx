import type { HealthResponse } from '@sagax/shared';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../modules/ui/index.ts';

// Placeholder home: proves the app builds and reads the shared API contract.
const health: HealthResponse = { status: 'ok' };

export default function Home() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Sagax</Text>
      <Text style={styles.subtitle}>Monte d'un niveau chaque jour. ({health.status})</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing(4),
  },
  title: { fontSize: 32, fontWeight: '800', color: colors.ink },
  subtitle: { marginTop: spacing(2), fontSize: 16, color: colors.muted },
});

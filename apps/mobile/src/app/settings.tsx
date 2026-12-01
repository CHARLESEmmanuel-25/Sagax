import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { feedback } from '../modules/feedback/index.ts';
import { errors } from '../modules/errors/index.ts';
import { DEFAULT_SETTINGS, type Settings } from '../modules/settings/index.ts';
import { Button, Card, Screen, TopBar, Txt, colors, sizes, spacing } from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

const ROWS: { key: keyof Settings; title: string; detail: string }[] = [
  { key: 'music', title: 'Musique', detail: 'Ambiance douce sur l’accueil et les résultats' },
  { key: 'sounds', title: 'Sons', detail: 'Bonnes réponses, combos, fin de séance' },
  { key: 'haptics', title: 'Vibrations', detail: 'Petites secousses à chaque réponse' },
];

/** Settings, saved on the phone. Dev section (charter, reset) only in development builds. */
export default function SettingsScreen() {
  const { auth, settings, tasks } = useServices();
  const [values, setValues] = useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    void settings.load().then(setValues);
  }, [settings]);

  function toggle(key: keyof Settings, on: boolean) {
    setValues((v) => ({ ...v, [key]: on }));
    settings.set({ [key]: on }).then(
      (saved) => {
        setValues(saved);
        feedback.configure(saved);
      },
      (e: unknown) => errors.capture(e, { code: 'front.storage.write_failed', screen: 'settings' }),
    );
  }

  function reset() {
    Alert.alert(
      'Réinitialiser l’app ?',
      'Le joueur de ce téléphone est oublié, tu repars de la Bienvenue.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Réinitialiser',
          style: 'destructive',
          onPress: async () => {
            try {
              await settings.clear();
              await tasks.clear();
              feedback.configure(DEFAULT_SETTINGS);
              await auth.reset();
              await auth.ready();
              if (router.canDismiss()) router.dismissAll();
              router.replace('/');
            } catch (e) {
              errors.capture(e, { code: 'front.auth.reset_failed', screen: 'settings' });
              Alert.alert('Oups', 'La réinitialisation a échoué. Vérifie ta connexion.');
            }
          },
        },
      ],
    );
  }

  return (
    <Screen>
      <TopBar title="Réglages" />
      <ScrollView contentContainerStyle={styles.body}>
        <Card style={styles.list}>
          {ROWS.map((r, i) => (
            <View key={r.key} style={[styles.row, i > 0 && styles.separator]}>
              <View style={styles.grow}>
                <Txt v="label">{r.title}</Txt>
                <Txt v="legende" color="inkMuted">
                  {r.detail}
                </Txt>
              </View>
              <Switch
                accessibilityLabel={r.title}
                value={values[r.key]}
                onValueChange={(on) => toggle(r.key, on)}
                trackColor={{ true: colors.bleu, false: colors.surface2 }}
                ios_backgroundColor={colors.surface2}
              />
            </View>
          ))}
        </Card>

        {__DEV__ && (
          <View style={styles.dev}>
            <Txt v="data" color="inkMuted">
              DÉVELOPPEUR
            </Txt>
            <Button variant="secondary" onPress={() => router.push('/charte')}>
              Charte graphique
            </Button>
            <Button variant="secondary" onPress={reset}>
              Réinitialiser l’app
            </Button>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(6), paddingVertical: spacing(4) },
  list: { paddingVertical: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(4),
    paddingVertical: spacing(4),
  },
  separator: { borderTopWidth: sizes.hairline, borderTopColor: colors.trait },
  grow: { flex: 1, gap: spacing(1) },
  dev: { gap: spacing(3) },
});

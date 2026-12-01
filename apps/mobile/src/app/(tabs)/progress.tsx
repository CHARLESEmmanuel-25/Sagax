import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ApiError } from '../../modules/api/index.ts';
import { rememberLevel } from '../../modules/engagement/index.ts';
import { Sax } from '../../modules/mascot/index.ts';
import { buildProgress, type ProgressScreen } from '../../modules/progress/index.ts';
import {
  Blurred,
  Card,
  Chip,
  Loading,
  MedalBadge,
  Problem,
  Screen,
  SegmentBar,
  Txt,
  fonts,
  spacing,
} from '../../modules/ui/index.ts';
import { useServices } from '../../services-context.tsx';

const LOCKED_ROWS = [
  'Suites logiques',
  'Logique & déduction',
  'Raisonnement verbal',
  'Calcul & numérique',
];

/** Progression (maquette 14-progression): readiness, categories (Premium), numbers, medals. */
export default function Progress() {
  const { api, tracer } = useServices();
  const [view, setView] = useState<ProgressScreen | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    // Category stats are Premium: premium_required means « locked », not an error.
    const stats = api
      .getStats()
      .catch((e: unknown) =>
        e instanceof ApiError && e.code === 'premium_required' ? null : Promise.reject(e),
      );
    Promise.all([api.getEngagement(), api.getReadiness(), stats]).then(
      ([e, r, s]) => {
        rememberLevel(e.level.level);
        setView(buildProgress(e, r, s));
      },
      (err: unknown) => {
        tracer.error(err, { screen: 'progress' });
        setFailed(true);
      },
    );
  }, [api, tracer]);
  useFocusEffect(load);

  if (failed)
    return (
      <Problem title="Oups, ta progression n’a pas chargé." text="On réessaie ?" onPress={load} />
    );
  if (!view) return <Loading />;

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Txt v="titre">Ta progression</Txt>
          <View style={styles.headerRight}>
            <Sax level={view.level} size={70} />
            <View>
              <Chip tone="outline">{`NIV. ${view.level}`}</Chip>
            </View>
          </View>
        </View>

        {view.readiness !== null && (
          <Card style={styles.gap2}>
            <View style={styles.row}>
              <Txt v="label">Préparation au test</Txt>
              <Txt v="data">{`${view.readiness}/100`}</Txt>
            </View>
            <SegmentBar total={10} value={Math.round(view.readiness / 10)} hideValue />
          </Card>
        )}

        <Card style={styles.categories}>
          <View style={styles.row}>
            <Txt v="label">Par catégorie</Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Premium"
              disabled={view.categories !== null}
              onPress={() => router.push('/paywall')}
            >
              <Chip tone="orSoft" icon="lock">
                PREMIUM
              </Chip>
            </Pressable>
          </View>
          {(view.categories ?? LOCKED_ROWS.map((label) => ({ label, rate: null }))).map((c) => (
            <View key={c.label} style={styles.gap1}>
              <View style={styles.row}>
                <Txt v="labelPetit">{c.label}</Txt>
                <Txt v="data">{c.rate === null ? '–' : `${c.rate} %`}</Txt>
              </View>
              {view.categories ? (
                <SegmentBar total={10} value={Math.round((c.rate ?? 0) / 10)} hideValue />
              ) : (
                <Blurred lines={1} />
              )}
            </View>
          ))}
        </Card>

        <View style={styles.numbers}>
          {view.numbers.map((n) => (
            <Card key={n.label} style={styles.number}>
              <Txt v="titre" style={styles.mono}>
                {n.value}
              </Txt>
              <Txt v="petit" color="inkMuted">
                {n.label}
              </Txt>
            </Card>
          ))}
        </View>

        <View style={styles.row}>
          <Txt v="label">Médailles</Txt>
          <Txt v="data">{view.medalCount}</Txt>
        </View>
        <View style={styles.medals}>
          {view.medals.map((m) => (
            <View key={m.id} style={styles.medal}>
              <MedalBadge title={m.title} earned={m.earned} />
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(4), paddingTop: spacing(2), paddingBottom: spacing(6) },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  headerRight: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing(2) },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gap1: { gap: spacing(1.5) },
  gap2: { gap: spacing(2) },
  categories: { gap: spacing(3.5) },
  numbers: { flexDirection: 'row', gap: spacing(2.5) },
  number: { flex: 1, padding: spacing(3), gap: spacing(0.5) },
  mono: { fontFamily: fonts.mono700 },
  medals: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing(4) },
  medal: { width: '25%', paddingHorizontal: spacing(1) },
});

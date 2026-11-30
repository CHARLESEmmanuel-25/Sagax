import { CATEGORIES } from '@sagax/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { buildHome, type HomeView } from '../modules/engagement/index.ts';
import { CATEGORY_LABELS } from '../modules/game/index.ts';
import {
  Body,
  Button,
  Card,
  Chip,
  Label,
  Mono,
  Screen,
  Segments,
  Title,
  colors,
  fonts,
  radius,
  spacing,
} from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

/** Home (maquette « Accueil »): everything comes from the back, reloaded each time the screen shows. */
export default function Home() {
  const { api, tracer } = useServices();
  const [home, setHome] = useState<HomeView | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([
      api.getEngagement(),
      api.getReadiness(),
      api.getFocus(),
      api.getEntitlements(),
    ]).then(
      ([e, r, f, rights]) => setHome(buildHome(e, r, f, rights)),
      (err: unknown) => {
        tracer.error(err, { screen: 'home' });
        setFailed(true);
      },
    );
  }, [api, tracer]);
  useFocusEffect(load);

  if (failed) {
    return (
      <Screen>
        <View style={styles.center}>
          <Title size={24}>Oups, l’accueil n’a pas chargé.</Title>
          <Body muted>Sax a perdu le fil. On réessaie ?</Body>
          <Button label="Réessayer" onPress={load} />
        </View>
      </Screen>
    );
  }
  if (!home) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.blue} />
        </View>
      </Screen>
    );
  }

  const chooseTraining = () =>
    Alert.alert('Entraînement', 'Quelle catégorie veux-tu travailler ?', [
      ...CATEGORIES.map((category) => ({
        text: CATEGORY_LABELS[category],
        onPress: () =>
          router.push({ pathname: '/session/[mode]', params: { mode: 'training', category } }),
      })),
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  const startFullTest = () =>
    home.fullTest.available
      ? router.push('/session/full_test')
      : Alert.alert(
          'Test complet',
          'Ton test complet gratuit de la semaine est déjà passé. Reviens lundi !',
        );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.row}>
          <Title>Sagax</Title>
          <View style={styles.chips}>
            <Chip tone="gold" label={`SÉRIE ${home.streak}`} />
            <Chip label={`NIV. ${home.level}`} />
          </View>
        </View>

        {home.testCard && (
          <View style={styles.testCard}>
            <Label color={colors.gold}>{home.testCard.label}</Label>
            <Text style={styles.countdown}>{home.testCard.countdown}</Text>
            <Text style={styles.readiness}>{`Préparation ${home.testCard.readiness}/100`}</Text>
            <Segments
              total={10}
              filled={Math.round(home.testCard.readiness / 10)}
              color={colors.gold}
            />
          </View>
        )}

        <View style={{ gap: spacing(2) }}>
          <View style={styles.row}>
            <Body bold>Objectif du jour</Body>
            <Mono>{home.goal.label}</Mono>
          </View>
          <Segments total={home.goal.target} filled={home.goal.correct} />
          {home.goal.message && <Body muted>{home.goal.message}</Body>}
        </View>

        <Card style={{ gap: spacing(3) }}>
          <Label>Séance du jour · 3 min</Label>
          <Title size={24}>10 questions sur tes points faibles</Title>
          {home.priority ? <Body muted>{home.priority}</Body> : null}
          <Button label="Commencer la séance" onPress={() => router.push('/session/daily')} />
        </Card>

        <View style={styles.tiles}>
          <Tile
            title="Sprint 60 s"
            detail={home.sprintRecord}
            tone="gold"
            onPress={() => router.push('/session/sprint')}
          />
          <Tile title="Test complet" detail={home.fullTest.label} onPress={startFullTest} />
          <Tile title="Entraînement" detail="4 CATÉGORIES" onPress={chooseTraining} />
        </View>
      </ScrollView>
    </Screen>
  );
}

function Tile({
  title,
  detail,
  onPress,
  tone,
}: {
  title: string;
  detail: string;
  onPress: () => void;
  tone?: 'gold';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.tile,
        tone === 'gold' && { backgroundColor: colors.gold, borderColor: colors.goldDark },
      ]}
    >
      <Text style={styles.tileTitle}>{title}</Text>
      <Mono size={11}>{detail}</Mono>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing(4) },
  body: { gap: spacing(5), paddingVertical: spacing(4) },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', gap: spacing(2) },
  testCard: {
    backgroundColor: colors.blue,
    borderRadius: radius + 4,
    padding: spacing(5),
    gap: spacing(2),
    borderBottomWidth: 4,
    borderBottomColor: colors.blueDark,
  },
  countdown: { fontFamily: fonts.title, fontSize: 36, color: colors.surface },
  readiness: { fontFamily: fonts.text, fontSize: 15, color: colors.surface },
  tiles: { flexDirection: 'row', gap: spacing(3) },
  tile: {
    flex: 1,
    minHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: radius,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
    padding: spacing(3),
    gap: spacing(2),
    justifyContent: 'space-between',
  },
  tileTitle: { fontFamily: fonts.heading, fontSize: 16, color: colors.ink },
});

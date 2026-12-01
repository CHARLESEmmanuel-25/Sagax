import { CATEGORIES } from '@sagax/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildHome, rememberLevel, type HomeView } from '../../modules/engagement/index.ts';
import { homeSituation, sax, type Said } from '../../modules/mascot/index.ts';
import { CATEGORY_LABELS } from '../../modules/game/index.ts';
import {
  Avatar,
  Loading,
  Problem,
  SaxBubble,
  Txt,
  Button,
  Card,
  Chip,
  Screen,
  SegmentBar,
  colors,
  fonts,
  radius,
  spacing,
} from '../../modules/ui/index.ts';
import { useServices } from '../../services-context.tsx';

/** Home (maquette « Accueil »): everything comes from the back, reloaded each time the screen shows. */
export default function Home() {
  const { api, tracer } = useServices();
  const [home, setHome] = useState<HomeView | null>(null);
  const [failed, setFailed] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([
      api.getEngagement(),
      api.getReadiness(),
      api.getFocus(),
      api.getEntitlements(),
    ]).then(
      ([e, r, f, rights]) => {
        rememberLevel(e.level.level);
        const line = homeSituation(e.streak.days);
        setSaid(sax.say(line.situation, line.vars));
        setHome(buildHome(e, r, f, rights));
      },
      (err: unknown) => {
        tracer.error(err, { screen: 'home' });
        setFailed(true);
      },
    );
  }, [api, tracer]);
  useFocusEffect(load);

  if (failed)
    return (
      <Problem
        title="Oups, l’accueil n’a pas chargé."
        text="Sax a perdu le fil. On réessaie ?"
        onPress={load}
      />
    );
  if (!home) return <Loading />;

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
    home.fullTest.available ? router.push('/session/full_test') : router.push('/paywall');

  return (
    <Screen tab>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ouvrir mon profil"
            onPress={() => router.navigate('/profile')}
          >
            <Avatar />
          </Pressable>
          <View style={styles.chips}>
            <Chip tone="or">{`SÉRIE ${home.streak}`}</Chip>
            <Chip>{`NIV. ${home.level}`}</Chip>
          </View>
        </View>

        {!home.testCard && (
          <SaxBubble mood={said?.mood} level={home.level} size={96} text={said?.text} />
        )}
        {home.testCard && (
          <View style={styles.testCard}>
            <View style={styles.cardSax}>
              <SaxBubble mood={said?.mood} level={home.level} size={96} />
            </View>
            <Txt v="data" color="or">
              {home.testCard.label}
            </Txt>
            <Text style={styles.countdown}>{home.testCard.countdown}</Text>
            <Text style={styles.readiness}>{`Préparation ${home.testCard.readiness}/100`}</Text>
            <SegmentBar
              total={10}
              value={Math.round(home.testCard.readiness / 10)}
              tone="or"
              label={`${home.testCard.readiness}/100`}
            />
            {said && (
              <View style={styles.cardBubble}>
                <Txt>{said.text}</Txt>
              </View>
            )}
          </View>
        )}

        <View style={{ gap: spacing(2) }}>
          <View style={styles.row}>
            <Txt v="label">Objectif du jour</Txt>
            <Txt v="data">{home.goal.label}</Txt>
          </View>
          <SegmentBar total={home.goal.target} value={home.goal.correct} />
          {home.goal.message && <Txt color="inkMuted">{home.goal.message}</Txt>}
        </View>

        <Card style={{ gap: spacing(3) }}>
          <Txt v="data" color="bleuText">
            Séance du jour · 3 min
          </Txt>
          <Txt v="titre">10 questions sur tes points faibles</Txt>
          {home.priority ? <Txt color="inkMuted">{home.priority}</Txt> : null}
          <Button onPress={() => router.push('/session/daily')}>Commencer la séance</Button>
        </Card>

        <View style={styles.tiles}>
          <Tile
            title="Sprint 60 s"
            detail={home.sprintRecord}
            tone="or"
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
  tone?: 'or';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.tile,
        tone === 'or' && { backgroundColor: colors.or, borderColor: colors.orDeep },
      ]}
    >
      <Text style={styles.tileTitle}>{title}</Text>
      <Txt v="legende">{detail}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(5), paddingVertical: spacing(4) },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', gap: spacing(2) },
  testCard: {
    backgroundColor: colors.bleu,
    borderRadius: radius.md,
    padding: spacing(5),
    gap: spacing(2),
    borderBottomWidth: 4,
    borderBottomColor: colors.bleuDeep,
  },
  cardSax: { position: 'absolute', right: spacing(4), top: spacing(3) },
  cardBubble: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(2),
    marginTop: spacing(2),
  },
  countdown: { fontFamily: fonts.rubik800, fontSize: 36, color: colors.surface },
  readiness: { fontFamily: fonts.inter500, fontSize: 15, color: colors.surface },
  tiles: { flexDirection: 'row', gap: spacing(3) },
  tile: {
    flex: 1,
    minHeight: 120,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.trait,
    padding: spacing(3),
    gap: spacing(2),
    justifyContent: 'space-between',
  },
  tileTitle: { fontFamily: fonts.rubik700, fontSize: 16, color: colors.ink },
});

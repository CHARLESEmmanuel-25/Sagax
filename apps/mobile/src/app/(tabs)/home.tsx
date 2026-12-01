import { CATEGORIES } from '@sagax/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  buildHome,
  rememberLevel,
  type HomeView,
  type Task,
} from '../../modules/engagement/index.ts';
import { useAmbientMusic } from '../../modules/feedback/index.ts';
import { errors } from '../../modules/errors/index.ts';
import { CATEGORY_LABELS } from '../../modules/game/index.ts';
import { Sax, homeSituation, sax, type Said } from '../../modules/mascot/index.ts';
import {
  Avatar,
  Button,
  Chip,
  EXTRUDE,
  Icon,
  Loading,
  Problem,
  Screen,
  SegmentBar,
  Txt,
  colors,
  radius,
  shadows,
  sizes,
  spacing,
  type IconName,
} from '../../modules/ui/index.ts';
import { useServices } from '../../services-context.tsx';

type Loaded = { home: HomeView; done: Task[]; said: Said | null };

/** Home (maquette 08-accueil): everything comes from the back, reloaded each time the screen shows. */
export default function Home() {
  const { api, tasks } = useServices();
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  useAmbientMusic();

  const load = useCallback(() => {
    setFailed(false);
    Promise.all([
      api.getEngagement(),
      api.getReadiness(),
      api.getFocus(),
      api.getEntitlements(),
      tasks.doneToday(),
    ]).then(
      ([e, r, f, rights, done]) => {
        rememberLevel(e.level.level);
        const line = homeSituation(e.streak.days);
        setData({
          home: buildHome(e, r, f, rights),
          done,
          said: sax.say(line.situation, line.vars),
        });
      },
      (err: unknown) => {
        errors.capture(err, { screen: 'home' });
        setFailed(true);
      },
    );
  }, [api, tasks]);
  useFocusEffect(load);

  if (failed)
    return (
      <Problem
        title="Oups, l’accueil n’a pas chargé."
        text="Sax a perdu le fil. On réessaie ?"
        onPress={load}
      />
    );
  if (!data) return <Loading />;
  const { home, done, said } = data;
  const isDone = (t: Task) => done.includes(t);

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
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ouvrir mon profil"
            onPress={() => router.navigate('/profile')}
          >
            <Avatar />
          </Pressable>
          <View style={styles.chips}>
            <Chip tone="or" icon="flame">{`${home.streak}`}</Chip>
            <View style={styles.levelChip}>
              <Chip>{`NIV. ${home.level}`}</Chip>
              <View
                style={styles.xpTrack}
                accessibilityRole="progressbar"
                accessibilityLabel={home.levelCard.xpLabel}
              >
                <View style={[styles.xpFill, { flex: home.levelCard.progress }]} />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.blueCard}>
          <View style={styles.blueRow}>
            <View style={styles.blueText}>
              {home.testCard ? (
                <>
                  <Txt v="data" color="or">
                    {home.testCard.label}
                  </Txt>
                  <Txt v="display" color="onBleu">
                    {home.testCard.countdown}
                  </Txt>
                  <Txt v="petit" color="bleuSoft">
                    {`Préparation ${home.testCard.readiness}/100`}
                  </Txt>
                  <SegmentBar
                    total={10}
                    value={Math.round(home.testCard.readiness / 10)}
                    tone="or"
                    height={8}
                    hideValue
                  />
                </>
              ) : (
                <>
                  <Txt v="data" color="or">
                    TON NIVEAU
                  </Txt>
                  <Txt v="display" color="onBleu">{`Niveau ${home.level}`}</Txt>
                  <Txt v="petit" color="bleuSoft">
                    {`${home.levelCard.title} · ${home.levelCard.xpLabel}`}
                  </Txt>
                  <SegmentBar
                    total={10}
                    value={Math.floor(home.levelCard.progress * 10)}
                    tone="or"
                    height={8}
                    hideValue
                  />
                </>
              )}
            </View>
            <Sax mood={said?.mood ?? 'neutral'} level={home.level} size={132} />
          </View>
          {said && (
            <View style={styles.bubble} accessibilityLiveRegion="polite">
              <Txt>{said.text}</Txt>
            </View>
          )}
        </View>

        <View style={styles.goal}>
          <View style={styles.rowBetween}>
            <Txt v="label">Objectif du jour</Txt>
            <Txt v="data">{home.goal.label}</Txt>
          </View>
          <SegmentBar total={home.goal.target} value={home.goal.correct} height={12} hideValue />
          <Txt v="legende" color="inkMuted">
            {home.goal.message}
          </Txt>
        </View>

        <View style={[styles.card, styles.sessionCard]}>
          <View style={styles.rowBetween}>
            <Txt v="data" color="bleuText">
              SÉANCE DU JOUR · 3 MIN
            </Txt>
            {isDone('daily') ? <Done /> : <Icon name="target" color="bleu" />}
          </View>
          <Txt v="titre">10 questions sur tes points faibles</Txt>
          {home.priority ? <Txt color="inkMuted">{home.priority}</Txt> : null}
          <Button onPress={() => router.push('/session/daily')}>Commencer la séance</Button>
        </View>

        <View style={styles.tiles}>
          <Tile
            icon="bolt"
            title="Sprint 60 s"
            detail={home.sprintRecord}
            tone="or"
            done={isDone('sprint')}
            onPress={() => router.push('/session/sprint')}
          />
          <Tile
            icon="clock"
            title="Test complet"
            detail={home.fullTest.label}
            done={isDone('full_test')}
            onPress={startFullTest}
          />
          <Tile
            icon="target"
            title="Entraînement"
            detail="4 CATÉGORIES"
            done={isDone('training')}
            onPress={chooseTraining}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

/** Tick of a task done today. */
function Done() {
  return (
    <View style={styles.done} accessible accessibilityLabel="Fait aujourd’hui">
      <Icon name="check" size={sizes.iconSmall} color="onBleu" />
    </View>
  );
}

function Tile({
  icon,
  title,
  detail,
  onPress,
  tone,
  done,
}: {
  icon: IconName;
  title: string;
  detail: string;
  onPress: () => void;
  tone?: 'or';
  done: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}${done ? ', fait aujourd’hui' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        styles.tile,
        tone === 'or' && styles.tileOr,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.rowBetween}>
        <Icon name={icon} />
        {done && <Done />}
      </View>
      <Txt v="labelPetit" fit>
        {title}
      </Txt>
      <Txt v="dataPetit">{detail}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(4), paddingTop: spacing(2), paddingBottom: spacing(6) },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', gap: spacing(2), alignItems: 'flex-start' },
  levelChip: { gap: spacing(1) },
  xpTrack: {
    flexDirection: 'row',
    height: sizes.xpBar,
    borderRadius: radius.segment,
    backgroundColor: colors.trait,
    overflow: 'hidden',
  },
  xpFill: { backgroundColor: colors.bleu },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  blueCard: {
    backgroundColor: colors.bleu,
    borderColor: colors.bleuDeep,
    borderWidth: sizes.border,
    borderRadius: radius.md,
    padding: spacing(4),
    gap: spacing(3),
    boxShadow: shadows.extrudeBleu,
    marginBottom: EXTRUDE,
  },
  blueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  blueText: { flex: 1, gap: spacing(1.5) },
  bubble: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing(3),
    paddingVertical: spacing(2),
  },
  goal: { gap: spacing(2) },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.trait,
    borderWidth: sizes.border,
    borderRadius: radius.md,
    boxShadow: shadows.extrudeSoft,
    marginBottom: EXTRUDE,
  },
  sessionCard: { padding: spacing(4), gap: spacing(3) },
  tiles: { flexDirection: 'row', gap: spacing(2) },
  tile: { flex: 1, padding: spacing(2.5), gap: spacing(1.5), minHeight: spacing(30) },
  tileOr: { backgroundColor: colors.or },
  pressed: { transform: [{ translateY: EXTRUDE }], boxShadow: 'none' },
  done: {
    width: sizes.icon,
    height: sizes.icon,
    borderRadius: radius.xs,
    backgroundColor: colors.bleu,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

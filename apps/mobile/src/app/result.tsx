import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { rememberLevel } from '../modules/engagement/index.ts';
import { errors } from '../modules/errors/index.ts';
import { feedback as fx, useAmbientMusic } from '../modules/feedback/index.ts';
import { Sax, endSituation, sax, type Mood, type Said } from '../modules/mascot/index.ts';
import { buildResult, getFinished, type Mistake, type Run } from '../modules/game/index.ts';
import {
  Blurred,
  Txt,
  Button,
  Card,
  Chip,
  CubeRain,
  FillBar,
  Lively,
  Medal,
  SaxBubble,
  StairsHome,
  Screen,
  SegmentBar,
  colors,
  useCountUp,
  goHome,
  spacing,
  type,
} from '../modules/ui/index.ts';
import { useServices } from '../services-context.tsx';

const inviteSoon = () =>
  Alert.alert(
    'Bientôt',
    'La création de compte arrive dans une prochaine version. Tes réponses sont déjà gardées : rien ne sera perdu.',
  );

export default function Result() {
  const { auth, tasks } = useServices();
  const finished = getFinished();
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [showCorrection, setShowCorrection] = useState(false);
  // Sax's end-of-session line, picked once for this screen.
  const [said] = useState<Said | null>(() => {
    if (!finished) return null;
    const { score, reward } = finished.summary;
    const end = endSituation({
      percent: score.percent,
      mistakes: score.total - score.correct,
      leveledUp: reward.level.leveledUp,
      level: reward.level.level,
    });
    return sax.say(end.situation, end.vars);
  });
  const level = finished?.summary.reward.level.level ?? 1;
  useEffect(() => rememberLevel(level), [level]);
  const mode = finished?.summary.mode;
  useEffect(() => {
    if (mode)
      tasks
        .markDone(mode)
        .catch((e: unknown) =>
          errors.capture(e, { code: 'front.storage.write_failed', screen: 'result' }),
        );
  }, [mode, tasks]);

  // The reward, in order: the score counts up with a rising tick, victory sound; then the XP
  // fills the level bar and Sax jumps; a new level or medal brings a jingle and a rain of cubes.
  useAmbientMusic();
  const summary0 = finished?.summary;
  const counted = summary0 && summary0.mode !== 'placement' ? summary0.score.correct : 0;
  const [stage, setStage] = useState<'count' | 'fill' | 'party'>('count');
  const shown = useCountUp(counted, {
    onStep: (p) => fx.tick(p),
    onDone: () => {
      if (counted > 0) fx.victory();
      setStage('fill');
    },
  });
  const celebrate =
    !!summary0 && (summary0.reward.level.leveledUp || summary0.reward.newMedals.length > 0);
  useEffect(() => {
    if (stage !== 'fill' || !summary0) return;
    const id = setTimeout(() => {
      setStage('party');
      if (summary0.mode === 'placement') fx.play('sessionEnd');
      else if (summary0.reward.level.leveledUp) fx.play('levelUp');
      else if (summary0.reward.newMedals.length > 0) fx.play('medal');
    }, 900);
    return () => clearTimeout(id);
  }, [stage, summary0]);

  useEffect(() => {
    auth.ready().then(
      (s) => setIsAnonymous(s.isAnonymous),
      (e: unknown) => errors.capture(e, { code: 'front.auth.sign_in_failed', screen: 'result' }),
    );
  }, [auth]);
  const view = useMemo(
    () => (finished ? buildResult(finished.run, finished.summary, isAnonymous) : null),
    [finished, isAnonymous],
  );

  if (!finished || !view) return <Redirect href="/home" />;
  const { summary } = finished;
  const { reward, score } = summary;

  const mistakesCard = (
    <Card style={{ gap: spacing(3) }}>
      <Txt v="data" color="bleuText">
        {view.mistakes.length === 0
          ? 'Aucune erreur'
          : `Tes ${view.mistakes.length} erreur${view.mistakes.length > 1 ? 's' : ''}`}
      </Txt>
      {view.mistakes.map((m: Mistake) => (
        <View key={m.questionId} style={styles.mistake}>
          <Txt v="label">{m.prompt}</Txt>
          <Text style={styles.yours}>
            {m.yourAnswer ? `Ta réponse : ${m.yourAnswer}` : 'Pas de réponse'}
          </Text>
          {m.explanationVisible ? (
            <Txt>{`Bonne réponse : ${m.rightAnswer}. ${m.explanation ?? ''}`}</Txt>
          ) : (
            <Blurred />
          )}
        </View>
      ))}
      {view.invite && view.mistakes.length > 0 && (
        <Txt color="inkMuted">Les explications sont réservées aux inscrits.</Txt>
      )}
    </Card>
  );

  if (summary.mode === 'placement') {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.row}>
            <Txt v="display">Ton résultat</Txt>
            <Chip>{`${score.total} QUESTIONS`}</Chip>
          </View>
          <SaxBubble mood={said?.mood ?? 'joy'} level={level} size={96} text={said?.text} />
          <Txt v="chiffre">{`${score.percent} %`}</Txt>
          <Txt>{`${score.correct} bonne${score.correct > 1 ? 's' : ''} réponse${score.correct > 1 ? 's' : ''} sur ${score.total}${summary.startingLevel ? ` · niveau de départ ${summary.startingLevel}` : ''}`}</Txt>
          <Card style={{ gap: spacing(3) }}>
            {view.categories.map((c) => (
              <View key={c.category} style={{ gap: spacing(1.5) }}>
                <View style={styles.row}>
                  <Txt>{c.label}</Txt>
                  <Txt v="data">{`${c.percent} %`}</Txt>
                </View>
                <SegmentBar
                  total={10}
                  value={Math.round(c.percent / 10)}
                  label={`${c.percent} %`}
                />
              </View>
            ))}
          </Card>
          {mistakesCard}
        </ScrollView>
        <View style={styles.footer}>
          {view.invite ? <Button onPress={inviteSoon}>{view.invite}</Button> : null}
          <Button variant={view.invite ? 'secondary' : 'primary'} onPress={() => goHome()}>
            {view.invite ? 'Plus tard' : 'Continuer'}
          </Button>
        </View>
      </Screen>
    );
  }

  const levelInfo = reward.level;
  const inLevel = (xp: number) =>
    levelInfo.nextLevelXp
      ? Math.min(
          1,
          Math.max(
            0,
            (xp - levelInfo.levelStartXp) / (levelInfo.nextLevelXp - levelInfo.levelStartXp),
          ),
        )
      : 1;
  const levelTo = inLevel(levelInfo.xp);
  // A new level starts its bar from empty.
  const levelFrom = levelInfo.leveledUp ? 0 : inLevel(levelInfo.xp - reward.xp.total);

  return (
    <Screen>
      <View style={styles.header}>
        <Txt v="titre">Séance terminée</Txt>
        <Chip>{duration(finished.run)}</Chip>
      </View>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <ResultStairs level={level} mood={said?.mood ?? 'joy'} jump={stage === 'party' ? 1 : 0} />
        <View style={styles.scoreRow}>
          <Txt v="chiffre">{`${shown}/${score.total}`}</Txt>
          {said && (
            <Txt v="label" style={styles.scoreLine}>
              {said.text}
            </Txt>
          )}
        </View>
        <View style={styles.chips}>
          <Chip tone="or">{`+${reward.xp.total} XP`}</Chip>
          <Chip tone="or" icon="flame">
            {`${reward.streak.days} JOUR${reward.streak.days > 1 ? 'S' : ''}`}
          </Chip>
          <Chip>{`OBJECTIF ${Math.min(reward.dailyGoal.correct, reward.dailyGoal.target)}/${reward.dailyGoal.target}`}</Chip>
          {reward.sprintRecord?.isNew && (
            <Chip tone="bleu">{`NOUVEAU RECORD ${reward.sprintRecord.best}`}</Chip>
          )}
        </View>
        <View style={styles.level}>
          <View style={styles.row}>
            <Txt v="labelPetit">{`Niveau ${levelInfo.level} · ${levelInfo.title}`}</Txt>
            <Txt v="data">
              {levelInfo.nextLevelXp
                ? `${levelInfo.xp}/${levelInfo.nextLevelXp} XP`
                : `${levelInfo.xp} XP`}
            </Txt>
          </View>
          <FillBar from={levelFrom} to={stage === 'count' ? levelFrom : levelTo} />
        </View>
        {reward.newMedals.map((m) => (
          <Medal key={m.id} title={`Nouvelle médaille : ${m.title}`} halo />
        ))}
        {showCorrection && mistakesCard}
      </ScrollView>
      <View style={[styles.row, styles.footer]}>
        <View style={styles.grow}>
          <Button variant="secondary" onPress={() => setShowCorrection((v) => !v)}>
            {showCorrection ? 'Masquer' : 'Correction'}
          </Button>
        </View>
        <View style={styles.grow}>
          <Button onPress={goHome}>Continuer</Button>
        </View>
      </View>
      <CubeRain active={stage === 'party' && celebrate} />
    </Screen>
  );
}

/** Time spent answering, mm:ss. */
function duration(run: Run): string {
  const s = Math.round(run.answers.reduce((sum, a) => sum + a.timeMs, 0) / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** escalier-accueil.svg is 390 × 230; Sax stands on the top step (x 225–267, top face at y 58). */
const STAIRS = { width: 390, height: 230, saxHeight: 123, saxLeft: 206, saxTop: -57 } as const;

function ResultStairs({ level, mood, jump }: { level: number; mood: Mood; jump: number }) {
  const k = useWindowDimensions().width / STAIRS.width;
  return (
    <View style={[styles.stairs, { height: STAIRS.height * k }]}>
      <StairsHome width={STAIRS.width * k} height={STAIRS.height * k} />
      <View style={[styles.saxOnStairs, { left: STAIRS.saxLeft * k, top: STAIRS.saxTop * k }]}>
        <Lively mood={mood} jump={jump}>
          <Sax mood={mood} level={level} size={STAIRS.saxHeight * k} />
        </Lively>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(4), paddingVertical: spacing(5) },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing(2),
  },
  stairs: { marginHorizontal: -spacing(4), marginTop: spacing(14) },
  saxOnStairs: { position: 'absolute' },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing(3.5) },
  scoreLine: { flex: 1, paddingBottom: spacing(2) },
  level: { gap: spacing(1.5) },
  grow: { flex: 1 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing(3),
  },
  chips: { flexDirection: 'row', gap: spacing(2), flexWrap: 'wrap' },
  mistake: {
    gap: spacing(1),
    borderTopWidth: 1,
    borderTopColor: colors.trait,
    paddingTop: spacing(3),
  },
  yours: { ...type.label, color: colors.violetDeep },
  footer: { gap: spacing(2), paddingBottom: spacing(3) },
});

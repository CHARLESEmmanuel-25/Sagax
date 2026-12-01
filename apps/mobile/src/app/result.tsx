import { Redirect } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { rememberLevel } from '../modules/engagement/index.ts';
import { endSituation, sax, type Said } from '../modules/mascot/index.ts';
import { buildResult, getFinished, type Mistake } from '../modules/game/index.ts';
import {
  Blurred,
  Txt,
  Button,
  Card,
  Chip,
  SaxBubble,
  Screen,
  SegmentBar,
  colors,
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
  const { auth } = useServices();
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

  useEffect(() => {
    auth.ready().then(
      (s) => setIsAnonymous(s.isAnonymous),
      () => undefined,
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

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Txt v="display">Séance terminée</Txt>
        <SaxBubble mood={said?.mood ?? 'joy'} level={level} size={96} text={said?.text} />
        <Txt v="chiffre">{`${score.correct}/${score.total}`}</Txt>
        <View style={styles.chips}>
          <Chip tone="or">{`+${reward.xp.total} XP`}</Chip>
          <Chip tone="or">{`${reward.streak.days} JOUR${reward.streak.days > 1 ? 'S' : ''}`}</Chip>
          <Chip>{`OBJECTIF ${reward.dailyGoal.correct}/${reward.dailyGoal.target}`}</Chip>
        </View>
        <View style={{ gap: spacing(2) }}>
          <View style={styles.row}>
            <Txt v="label">{`Niveau ${reward.level.level} · ${reward.level.title}`}</Txt>
            <Txt v="legende">
              {reward.level.nextLevelXp
                ? `${reward.level.xp}/${reward.level.nextLevelXp} XP`
                : `${reward.level.xp} XP`}
            </Txt>
          </View>
          <SegmentBar
            total={10}
            value={
              reward.level.nextLevelXp
                ? Math.floor(
                    (10 * (reward.level.xp - reward.level.levelStartXp)) /
                      (reward.level.nextLevelXp - reward.level.levelStartXp),
                  )
                : 10
            }
          />
        </View>
        {reward.newMedals.map((m) => (
          <Card key={m.id} style={{ backgroundColor: colors.orSoft, borderColor: colors.or }}>
            <Txt v="label">{`Nouvelle médaille : ${m.title}`}</Txt>
          </Card>
        ))}
        {reward.sprintRecord?.isNew && (
          <Chip tone="bleu">{`NOUVEAU RECORD : ${reward.sprintRecord.best}`}</Chip>
        )}
        {showCorrection && mistakesCard}
      </ScrollView>
      <View style={[styles.row, styles.footer]}>
        <View style={{ flex: 1 }}>
          <Button variant="secondary" onPress={() => setShowCorrection((v) => !v)}>
            {showCorrection ? 'Masquer' : 'Correction'}
          </Button>
        </View>
        <View style={{ flex: 1 }}>
          <Button onPress={() => goHome()}>Continuer</Button>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing(4), paddingVertical: spacing(5) },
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

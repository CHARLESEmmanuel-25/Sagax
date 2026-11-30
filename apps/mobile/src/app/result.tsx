import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildResult, getFinished, type Mistake } from '../modules/game/index.ts';
import {
  Blurred,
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
  spacing,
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
      <Label>
        {view.mistakes.length === 0
          ? 'Aucune erreur'
          : `Tes ${view.mistakes.length} erreur${view.mistakes.length > 1 ? 's' : ''}`}
      </Label>
      {view.mistakes.map((m: Mistake) => (
        <View key={m.questionId} style={styles.mistake}>
          <Body bold>{m.prompt}</Body>
          <Text style={styles.yours}>
            {m.yourAnswer ? `Ta réponse : ${m.yourAnswer}` : 'Pas de réponse'}
          </Text>
          {m.explanationVisible ? (
            <Body>{`Bonne réponse : ${m.rightAnswer}. ${m.explanation ?? ''}`}</Body>
          ) : (
            <Blurred />
          )}
        </View>
      ))}
      {view.invite && view.mistakes.length > 0 && (
        <Body muted>Les explications sont réservées aux inscrits.</Body>
      )}
    </Card>
  );

  if (summary.mode === 'placement') {
    return (
      <Screen>
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.row}>
            <Title>Ton résultat</Title>
            <Chip label={`${score.total} QUESTIONS`} />
          </View>
          <Mono size={56}>{`${score.percent} %`}</Mono>
          <Body>{`${score.correct} bonne${score.correct > 1 ? 's' : ''} réponse${score.correct > 1 ? 's' : ''} sur ${score.total}${summary.startingLevel ? ` · niveau de départ ${summary.startingLevel}` : ''}`}</Body>
          <Card style={{ gap: spacing(3) }}>
            {view.categories.map((c) => (
              <View key={c.category} style={{ gap: spacing(1.5) }}>
                <View style={styles.row}>
                  <Body>{c.label}</Body>
                  <Mono>{`${c.percent} %`}</Mono>
                </View>
                <Segments total={10} filled={Math.round(c.percent / 10)} />
              </View>
            ))}
          </Card>
          {mistakesCard}
        </ScrollView>
        <View style={styles.footer}>
          {view.invite ? <Button label={view.invite} onPress={inviteSoon} /> : null}
          <Button
            variant={view.invite ? 'ghost' : 'primary'}
            label={view.invite ? 'Plus tard' : 'Continuer'}
            onPress={() => router.replace('/home')}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <Title>Séance terminée</Title>
        <Mono size={64}>{`${score.correct}/${score.total}`}</Mono>
        <View style={styles.chips}>
          <Chip tone="gold" label={`+${reward.xp.total} XP`} />
          <Chip
            tone="gold"
            label={`${reward.streak.days} JOUR${reward.streak.days > 1 ? 'S' : ''}`}
          />
          <Chip label={`OBJECTIF ${reward.dailyGoal.correct}/${reward.dailyGoal.target}`} />
        </View>
        <View style={{ gap: spacing(2) }}>
          <View style={styles.row}>
            <Body bold>{`Niveau ${reward.level.level} · ${reward.level.title}`}</Body>
            <Mono size={13}>
              {reward.level.nextLevelXp
                ? `${reward.level.xp}/${reward.level.nextLevelXp} XP`
                : `${reward.level.xp} XP`}
            </Mono>
          </View>
          <Segments
            total={10}
            filled={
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
          <Card key={m.id} style={{ backgroundColor: colors.goldSoft, borderColor: colors.gold }}>
            <Body bold>{`Nouvelle médaille : ${m.title}`}</Body>
          </Card>
        ))}
        {reward.sprintRecord?.isNew && (
          <Chip tone="blue" label={`NOUVEAU RECORD : ${reward.sprintRecord.best}`} />
        )}
        {showCorrection && mistakesCard}
      </ScrollView>
      <View style={[styles.row, styles.footer]}>
        <View style={{ flex: 1 }}>
          <Button
            variant="secondary"
            label={showCorrection ? 'Masquer' : 'Correction'}
            onPress={() => setShowCorrection((v) => !v)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Continuer" onPress={() => router.replace('/home')} />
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
    borderTopColor: colors.line,
    paddingTop: spacing(3),
  },
  yours: { fontFamily: fonts.textBold, fontSize: 15, color: colors.violet },
  footer: { gap: spacing(2), paddingBottom: spacing(3) },
});

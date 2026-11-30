import type { Category, Mode } from '@sagax/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../../modules/api/index.ts';
import {
  answer,
  CATEGORY_LABELS,
  comboLabel,
  currentQuestion,
  explanationAccess,
  finish,
  INVITE,
  modeRules,
  next,
  setFinished,
  startRun,
  toCompleteRequest,
  type Run,
} from '../../modules/game/index.ts';
import {
  Blurred,
  Body,
  Button,
  Card,
  Chip,
  Choice,
  Label,
  Mono,
  Screen,
  Segments,
  Title,
  colors,
  fonts,
  spacing,
  type ChoiceState,
} from '../../modules/ui/index.ts';
import { useServices } from '../../services-context.tsx';

const MODES: Mode[] = ['placement', 'daily', 'sprint', 'full_test', 'training'];

export default function SessionScreen() {
  const params = useLocalSearchParams<{ mode: string; category?: string }>();
  const mode = (MODES.includes(params.mode as Mode) ? params.mode : 'daily') as Mode;
  const rules = modeRules(mode);
  const { api, auth, tracer } = useServices();

  const [run, setRun] = useState<Run | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(rules.timeLimitS);
  const [problem, setProblem] = useState<string | null>(null);
  const [tipXp, setTipXp] = useState(false);
  const shownAt = useRef(Date.now());
  const completing = useRef(false);

  useEffect(() => {
    const category = params.category as Category | undefined;
    api.startSession(category ? { mode, category } : { mode }).then(
      (s) => {
        setRun(startRun(s));
        shownAt.current = Date.now();
      },
      (e: unknown) =>
        setProblem(
          e instanceof ApiError && e.code === 'quota_exceeded'
            ? 'Ton test complet gratuit de la semaine est déjà passé. Reviens lundi !'
            : 'Oups, la séance n’a pas pu démarrer.',
        ),
    );
    auth.ready().then(
      (s) => setIsAnonymous(s.isAnonymous),
      () => undefined,
    );
  }, [api, auth, mode, params.category]);

  const complete = useCallback(
    async (done: Run) => {
      if (completing.current) return;
      completing.current = true;
      try {
        const summary = await api.completeSession(done.sessionId, toCompleteRequest(done));
        setFinished(done, summary);
        router.replace('/result');
      } catch (e) {
        tracer.error(e, { step: 'completeSession' });
        completing.current = false;
        setProblem('Oups, ton résultat n’a pas pu être envoyé.');
      }
    },
    [api, tracer],
  );

  // Chrono (sprint 60 s, full test 15 min), from the first question; time up → finish with what was answered.
  const started = run !== null;
  useEffect(() => {
    if (rules.timeLimitS === null || !started) return;
    const id = setInterval(
      () => setSecondsLeft((s) => (s === null ? s : Math.max(0, s - 1))),
      1000,
    );
    return () => clearInterval(id);
  }, [rules.timeLimitS, started]);
  useEffect(() => {
    if (secondsLeft === 0 && run && !run.finished) void complete(finish(run));
  }, [secondsLeft, run, complete]);

  const advance = useCallback(
    (r: Run) => {
      const after = next(r);
      setSelected(null);
      setTipXp(false);
      shownAt.current = Date.now();
      if (after.finished) void complete(after);
      else setRun(after);
    },
    [complete],
  );

  function validate() {
    if (!run || selected === null) return;
    const answered = answer(run, selected, Date.now() - shownAt.current);
    if (!rules.feedback) return advance(answered);
    setRun(answered);
    if (answered.last?.correct || !rules.oupsPanel) setTimeout(() => advance(answered), 700);
    else if (!isAnonymous && answered.last) {
      api.readExplanation(answered.sessionId, answered.last.questionId).then(
        (r) => setTipXp(r.awarded),
        () => undefined,
      );
    }
  }

  if (problem) {
    return (
      <Screen>
        <View style={styles.center}>
          <Title size={24}>{problem}</Title>
          <Button label="Retour à l’accueil" onPress={() => router.replace('/home')} />
        </View>
      </Screen>
    );
  }
  const question = run ? currentQuestion(run) : undefined;
  if (!run || !question) {
    return (
      <Screen>
        <View style={styles.center}>
          <ActivityIndicator color={colors.blue} />
        </View>
      </Screen>
    );
  }

  const feedback = run.last;
  const state = (i: number): ChoiceState => {
    if (!feedback) return selected === i ? 'selected' : 'idle';
    if (i === feedback.rightIndex) return 'right';
    if (i === feedback.choiceIndex) return 'wrong';
    return 'idle';
  };
  const showOups = feedback && !feedback.correct && rules.oupsPanel;
  const access = explanationAccess(isAnonymous);
  const clock =
    secondsLeft === null
      ? null
      : `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;

  return (
    <Screen tint={showOups ? colors.violetSoft : colors.background}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quitter la séance"
          onPress={() => router.replace('/home')}
        >
          <Text style={styles.close}>✕</Text>
        </Pressable>
        <View style={styles.headerRight}>
          {clock && <Mono size={16}>{clock}</Mono>}
          {rules.feedback && (
            <Chip tone={run.combo >= 3 ? 'gold' : 'neutral'} label={comboLabel(run.combo)} />
          )}
        </View>
      </View>
      <View style={styles.progress}>
        <View style={{ flex: 1 }}>
          <Segments total={run.questions.length} filled={run.index + (feedback ? 1 : 0)} />
        </View>
        <Mono
          size={13}
        >{`Q ${String(run.index + 1).padStart(2, '0')}/${run.questions.length}`}</Mono>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Card>
          <Label>{CATEGORY_LABELS[question.category]}</Label>
          <Text style={styles.prompt}>{question.prompt}</Text>
        </Card>
        <View style={styles.choices}>
          {question.choices.map((c, i) => (
            <Choice
              key={i}
              index={i}
              label={c}
              state={state(i)}
              disabled={!!feedback}
              onPress={() => setSelected(i)}
            />
          ))}
        </View>

        {showOups && (
          <View style={styles.oups}>
            <Title size={24}>Oups ! Même les renards se trompent.</Title>
            <Card>
              <View style={styles.tipHeader}>
                <Label color={colors.violet}>L’astuce</Label>
                {tipXp && <Chip tone="gold" label="+2 XP CURIOSITÉ" />}
              </View>
              {access.visible ? <Body>{question.explanation}</Body> : <Blurred />}
              {!access.visible && (
                <Body muted>{`${INVITE} : crée ton compte pour lire les astuces.`}</Body>
              )}
            </Card>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {showOups ? (
          <Button label="Compris, on continue" onPress={() => advance(run)} />
        ) : !feedback ? (
          <Button
            label={mode === 'full_test' ? 'Suivante' : 'Valider'}
            onPress={validate}
            disabled={selected === null}
          />
        ) : null}
        {rules.hint && <Text style={styles.hint}>{rules.hint}</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing(6) },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing(2),
  },
  headerRight: { flexDirection: 'row', gap: spacing(3), alignItems: 'center' },
  close: { fontSize: 24, color: colors.ink, padding: spacing(1) },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), marginTop: spacing(4) },
  body: { gap: spacing(4), paddingVertical: spacing(4) },
  prompt: {
    fontFamily: fonts.heading,
    fontSize: 24,
    lineHeight: 31,
    color: colors.ink,
    marginTop: spacing(2),
  },
  choices: { gap: spacing(3) },
  oups: { gap: spacing(3) },
  tipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing(2),
  },
  footer: { gap: spacing(2), paddingBottom: spacing(3) },
  hint: { fontFamily: fonts.text, fontSize: 13, color: colors.muted, textAlign: 'center' },
});

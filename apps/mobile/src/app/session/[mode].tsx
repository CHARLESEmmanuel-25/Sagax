import type { Category, Mode } from '@sagax/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../../modules/api/index.ts';
import { knownLevel } from '../../modules/engagement/index.ts';
import { Sax, sax, type Said } from '../../modules/mascot/index.ts';
import {
  answer,
  answerFacts,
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
  Txt,
  Button,
  Card,
  Chip,
  Answer,
  IconButton,
  Loading,
  Problem,
  SaxBubble,
  Screen,
  SegmentBar,
  colors,
  goBack,
  spacing,
  type,
  type AnswerState,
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
  const [said, setSaid] = useState<Said | null>(() =>
    mode === 'full_test' ? sax.say('beforeFullTest', {}, { fullTest: true }) : null,
  );
  const level = mode === 'placement' ? 1 : knownLevel();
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
      setSaid(null);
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
    const facts = answerFacts(answered, isAnonymous);
    setSaid(facts && sax.react(facts));
    // Long enough to read Sax, except in the 60 s sprint.
    const pause = mode === 'sprint' ? 700 : 1400;
    if (answered.last?.correct || !rules.oupsPanel) setTimeout(() => advance(answered), pause);
    else if (!isAnonymous && answered.last) {
      api.readExplanation(answered.sessionId, answered.last.questionId).then(
        (r) => setTipXp(r.awarded),
        () => undefined,
      );
    }
  }

  if (problem) return <Problem title={problem} action="Retour" onPress={goBack} />;
  const question = run ? currentQuestion(run) : undefined;
  if (!run || !question) return <Loading />;

  const quit = () =>
    Alert.alert('Quitter la séance ?', 'Tu vas perdre ta série en cours.', [
      { text: 'Rester', style: 'cancel' },
      { text: 'Quitter', style: 'destructive', onPress: goBack },
    ]);

  const feedback = run.last;
  const state = (i: number): AnswerState => {
    if (!feedback) return selected === i ? 'selected' : 'idle';
    if (i === feedback.rightIndex) return 'correct';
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
    <Screen tint={showOups ? 'violetSoft' : 'fond'}>
      <View style={styles.header}>
        <IconButton icon="close" label="Quitter la séance" onPress={quit} />
        <View style={styles.headerRight}>
          {clock && <Txt v="data">{clock}</Txt>}
          {rules.feedback && (
            <Chip tone={run.combo >= 3 ? 'or' : 'neutral'}>{comboLabel(run.combo)}</Chip>
          )}
        </View>
      </View>
      <View style={styles.progress}>
        <View style={{ flex: 1 }}>
          <SegmentBar total={run.questions.length} value={run.index + (feedback ? 1 : 0)} />
        </View>
        <Txt v="legende">{`Q ${String(run.index + 1).padStart(2, '0')}/${run.questions.length}`}</Txt>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Card>
          <Txt v="data" color="bleuText">
            {CATEGORY_LABELS[question.category]}
          </Txt>
          <Text style={styles.prompt}>{question.prompt}</Text>
        </Card>
        <View style={styles.choices}>
          {question.choices.map((c, i) => (
            <Answer
              key={i}
              index={(i + 1) as 1 | 2 | 3 | 4}
              state={state(i)}
              disabled={!!feedback}
              onPress={() => setSelected(i)}
            >
              {c}
            </Answer>
          ))}
        </View>

        {showOups && (
          <View style={styles.oups}>
            <View style={styles.oupsHeader}>
              <Sax mood="oops" level={level} size={88} />
              <Txt v="titre" style={styles.grow}>
                {said?.text ?? 'Pas encore !'}
              </Txt>
            </View>
            <Card>
              <View style={styles.tipHeader}>
                <Txt v="data" color="violet">
                  L’astuce
                </Txt>
                {tipXp && <Chip tone="or">+2 XP CURIOSITÉ</Chip>}
              </View>
              {access.visible ? <Txt>{question.explanation}</Txt> : <Blurred />}
              {!access.visible && (
                <Txt color="inkMuted">{`${INVITE} : crée ton compte pour lire les astuces.`}</Txt>
              )}
            </Card>
          </View>
        )}
      </ScrollView>

      {!showOups && (
        <SaxBubble mood={said?.mood ?? 'thinking'} level={level} size={56} text={said?.text} />
      )}
      <View style={styles.footer}>
        {showOups ? (
          <Button onPress={() => advance(run)}>Compris, on continue</Button>
        ) : !feedback ? (
          <Button onPress={validate} disabled={selected === null}>
            {mode === 'full_test' ? 'Suivante' : 'Valider'}
          </Button>
        ) : null}
        {rules.hint && <Text style={styles.hint}>{rules.hint}</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing(2),
  },
  headerRight: { flexDirection: 'row', gap: spacing(3), alignItems: 'center' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing(3), marginTop: spacing(4) },
  body: { gap: spacing(4), paddingVertical: spacing(4) },
  prompt: { ...type.question, color: colors.ink, marginTop: spacing(2) },
  choices: { gap: spacing(3) },
  oups: { gap: spacing(3) },
  oupsHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing(3) },
  grow: { flex: 1 },
  tipHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing(2),
  },
  footer: { gap: spacing(2), paddingBottom: spacing(3) },
  hint: { ...type.petit, color: colors.inkMuted, textAlign: 'center' },
});

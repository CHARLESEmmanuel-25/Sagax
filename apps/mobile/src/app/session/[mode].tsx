import type { Category, Mode } from '@sagax/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../../modules/api/index.ts';
import { knownLevel } from '../../modules/engagement/index.ts';
import { errors } from '../../modules/errors/index.ts';
import { answerEvent, feedback as fx } from '../../modules/feedback/index.ts';
import { sax, type Said } from '../../modules/mascot/index.ts';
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
  sessionXp,
  setFinished,
  startRun,
  toCompleteRequest,
  withFinalSuccess,
  type Run,
} from '../../modules/game/index.ts';
import {
  Answer,
  Blurred,
  Button,
  Chip,
  IconButton,
  Loading,
  OopsPanel,
  Problem,
  QuestionCard,
  SaxBubble,
  Screen,
  SegmentBar,
  Shake,
  Txt,
  XpFloat,
  goBack,
  spacing,
  type AnswerState,
} from '../../modules/ui/index.ts';
import { useServices } from '../../services-context.tsx';

const MODES: Mode[] = ['placement', 'daily', 'sprint', 'full_test', 'training'];

export default function SessionScreen() {
  const params = useLocalSearchParams<{ mode: string; category?: string }>();
  const mode = (MODES.includes(params.mode as Mode) ? params.mode : 'daily') as Mode;
  const rules = modeRules(mode);
  const { api, auth } = useServices();

  const [run, setRun] = useState<Run | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(rules.timeLimitS);
  const [problem, setProblem] = useState<string | null>(null);
  const [tipXp, setTipXp] = useState(false);
  const [float, setFloat] = useState({ id: 0, xp: 0 });
  const [shake, setShake] = useState(0);
  const [said, setSaid] = useState<Said | null>(() =>
    mode === 'full_test' ? sax.say('beforeFullTest', {}, { fullTest: true }) : null,
  );
  const level = mode === 'placement' ? 1 : knownLevel();
  const insets = useSafeAreaInsets();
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
          e instanceof ApiError && e.code === 'back.entitlements.quota_exceeded'
            ? 'Ton test complet gratuit de la semaine est déjà passé. Reviens lundi !'
            : 'Oups, la séance n’a pas pu démarrer.',
        ),
    );
    auth.ready().then(
      (s) => setIsAnonymous(s.isAnonymous),
      (e: unknown) => errors.capture(e, { code: 'front.auth.sign_in_failed', screen: 'session' }),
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
        errors.capture(e, { screen: 'session' });
        completing.current = false;
        setProblem('Oups, ton résultat n’a pas pu être envoyé.');
      }
    },
    [api],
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
      // Every session ends on a success: a missed last question brings an easier one.
      const after = next(withFinalSuccess(r));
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
    if (facts) fx.play(answerEvent(facts), { combo: answered.combo });
    const gained = sessionXp(answered) - sessionXp(run);
    if (gained > 0) setFloat({ id: Date.now(), xp: gained });
    if (!answered.last?.correct) setShake((n) => n + 1);
    // Long enough to read Sax, except in the 60 s sprint.
    const pause = mode === 'sprint' ? 700 : 1400;
    if (answered.last?.correct || !rules.oupsPanel) setTimeout(() => advance(answered), pause);
    else if (!isAnonymous && answered.last) {
      api.readExplanation(answered.sessionId, answered.last.questionId).then(
        (r) => setTipXp(r.awarded),
        (e: unknown) => errors.capture(e, { screen: 'session' }),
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

  const xp = sessionXp(run);

  return (
    <Screen ownBottom>
      <View style={styles.header}>
        <IconButton icon="close" label="Quitter la séance" onPress={quit} />
        <View style={styles.headerRight}>
          {clock && <Chip tone="outline">{clock}</Chip>}
          {rules.feedback && (
            <Chip tone={run.combo >= 3 ? 'or' : 'neutral'} icon="flame">
              {comboLabel(run.combo)}
            </Chip>
          )}
          {rules.feedback && (
            <View>
              <Chip>{`${xp} XP`}</Chip>
              <XpFloat id={float.id} xp={float.xp} />
            </View>
          )}
        </View>
      </View>
      <View style={styles.progress}>
        <View style={styles.grow}>
          <SegmentBar
            total={run.questions.length}
            value={run.index + (feedback ? 1 : 0)}
            hideValue
          />
        </View>
        <Txt v="data">{`Q ${String(run.index + 1).padStart(2, '0')}/${run.questions.length}`}</Txt>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Shake trigger={shake}>
          <QuestionCard
            category={CATEGORY_LABELS[question.category]}
            difficulty={question.difficulty}
          >
            {question.prompt}
          </QuestionCard>
        </Shake>
        <View style={[styles.choices, showOups && styles.grid]}>
          {question.choices.map((c, i) => (
            <View key={i} style={showOups ? styles.half : undefined}>
              <Answer
                index={(i + 1) as 1 | 2 | 3 | 4}
                state={state(i)}
                disabled={!!feedback}
                onPress={() => setSelected(i)}
              >
                {c}
              </Answer>
            </View>
          ))}
        </View>
      </ScrollView>

      {showOups ? (
        <OopsPanel
          level={level}
          title={said?.text ?? 'Pas encore !'}
          answer={question.choices[question.answerIndex] ?? ''}
          explanation={access.visible ? question.explanation : null}
          xp={tipXp ? CURIOSITY_XP : null}
          onContinue={() => advance(run)}
          bottomInset={insets.bottom}
        >
          <Blurred />
          <Txt color="inkMuted">{`${INVITE} : crée ton compte pour lire les astuces.`}</Txt>
        </OopsPanel>
      ) : (
        <View style={[styles.footer, { paddingBottom: spacing(3) + insets.bottom }]}>
          <SaxBubble mood={said?.mood ?? 'thinking'} level={level} size={56} text={said?.text} />
          {!feedback && (
            <Button onPress={validate} disabled={selected === null}>
              {mode === 'full_test' ? 'Suivante' : 'Valider'}
            </Button>
          )}
          {rules.hint && (
            <Txt v="legende" color="inkMuted">
              {rules.hint}
            </Txt>
          )}
        </View>
      )}
    </Screen>
  );
}

/** Curiosity XP for reading the tip after a mistake (the back's rule). */
const CURIOSITY_XP = 2;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing(2),
  },
  headerRight: { flexDirection: 'row', gap: spacing(2), alignItems: 'center' },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing(2.5),
    marginTop: spacing(3),
  },
  body: { gap: spacing(4), paddingVertical: spacing(4) },
  choices: { gap: spacing(3) },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  half: { width: '48%' },
  grow: { flex: 1 },
  footer: { gap: spacing(3) },
});

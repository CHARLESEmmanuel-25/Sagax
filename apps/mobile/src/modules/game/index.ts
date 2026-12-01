// Public API of the game module: local run logic (no scoring; the back's summary is the reference).
export { getFinished, setFinished } from './current.ts';
export { buildResult, CATEGORY_LABELS, type Mistake, type ResultView } from './result.ts';
export {
  answer,
  answerFacts,
  comboLabel,
  currentQuestion,
  explanationAccess,
  finish,
  INVITE,
  isCorrect,
  modeRules,
  next,
  sessionXp,
  startRun,
  toCompleteRequest,
  withFinalSuccess,
  type Feedback,
  type ModeRules,
  type Run,
} from './run.ts';

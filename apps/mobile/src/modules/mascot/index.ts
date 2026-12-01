// Public API of the mascot module (Sax's voice, see SAX.md). Everything else in this folder is private.
export { MESSAGES, type Message, type Mood, type Situation } from './messages.ts';
export {
  answerSituation,
  createSax,
  sax,
  type Answer,
  type Said,
  type SayOptions,
  type Variables,
} from './sax.ts';
export { Sax } from './Sax.tsx';

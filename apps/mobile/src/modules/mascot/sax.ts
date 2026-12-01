import { MESSAGES, type Message, type Mood, type Situation } from './messages.ts';

export type Said = { text: string; mood: Mood };
export type Variables = Record<string, string | number>;
export type SayOptions = { fullTest?: boolean };

export type Answer =
  | { correct: true; afterMistake: boolean; combo: number; difficulty: number; seconds: number }
  | { correct: false; mistakesInRow: number; anonymous: boolean };

const FAST_SECONDS = 8;
const COMBOS = { 3: 'combo3', 5: 'combo5', 10: 'combo10' } as const;

/**
 * Every situation an answer triggers, highest priority first:
 * rebound > combo > difficulty 3 > fast > correct (and struggle > wrong).
 */
export function answerSituation(a: Answer): Situation[] {
  if (!a.correct) {
    const wrong = a.anonymous ? 'wrongAnonymous' : 'wrong';
    return a.mistakesInRow >= 2 ? ['struggle', wrong] : [wrong];
  }
  const combo = COMBOS[a.combo as keyof typeof COMBOS];
  return [
    a.afterMistake && 'rebound',
    combo,
    a.difficulty === 3 && 'hard',
    a.seconds < FAST_SECONDS && 'fast',
    'correct',
  ].filter((s): s is Situation => typeof s === 'string');
}

/** End of a session: a new level first, then by score (80 % and more, 50 to 79 %, under 50 %). */
export function endSituation(end: {
  percent: number;
  mistakes: number;
  leveledUp: boolean;
  level: number;
}): { situation: Situation; vars: Variables } {
  const vars = { score: end.percent, mistakes: end.mistakes };
  if (end.leveledUp) return { situation: 'levelUp', vars: { n: end.level, ...vars } };
  const situation = end.percent >= 80 ? 'endHigh' : end.percent >= 50 ? 'endMid' : 'endLow';
  return { situation, vars };
}

/** Sax's line on the home screen: the streak when there is one, a warm welcome otherwise. */
export function homeSituation(streakDays: number): { situation: Situation; vars: Variables } {
  if (streakDays >= 7 && streakDays % 7 === 0) return { situation: 'streakWeek', vars: {} };
  if (streakDays >= 2) return { situation: 'streak', vars: { n: streakDays } };
  return { situation: 'comeback', vars: {} };
}

const VARIABLE = /\{(\w+)\}/g;

const fits = (m: Message, vars: Variables) =>
  [...m.text.matchAll(VARIABLE)].every(([, name]) => name !== undefined && name in vars);

const fill = (text: string, vars: Variables) =>
  text.replace(VARIABLE, (_, name: string) => String(vars[name]));

/**
 * Sax's voice. Picks a random line, never the previous one, alternating funny and plain
 * when possible, plain only during a full test.
 */
export function createSax({ random = Math.random }: { random?: () => number } = {}) {
  let last: Message | null = null;

  function say(situation: Situation, vars: Variables = {}, options: SayOptions = {}): Said | null {
    const { mood, messages } = MESSAGES[situation];
    const allowed = messages.filter((m) => fits(m, vars) && !(options.fullTest && m.humour));
    // Never the previous line, unless it is the only one left (better than a silent Sax).
    const fresh = allowed.filter((m) => m !== last);
    const usable = fresh.length > 0 ? fresh : allowed;
    const alternate = usable.filter((m) => last === null || m.humour !== last.humour);
    const pool = alternate.length > 0 ? alternate : usable;
    const picked = pool[Math.floor(random() * pool.length)];
    if (!picked) return null;
    last = picked;
    return { text: fill(picked.text, vars), mood };
  }

  /** Sax's reaction to an answer: the highest-priority situation that has a line to say. */
  function react(answer: Answer, options: SayOptions = {}): Said | null {
    for (const situation of answerSituation(answer)) {
      const said = say(situation, {}, options);
      if (said) return said;
    }
    return null;
  }

  return { say, react };
}

export const sax = createSax();

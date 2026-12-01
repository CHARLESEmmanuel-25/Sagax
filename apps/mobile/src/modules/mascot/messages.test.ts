/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MESSAGES } from './messages.ts';
import { answerSituation, createSax, endSituation, homeSituation } from './sax.ts';

const FORBIDDEN = [
  'génie',
  'intelligent',
  'surdoué',
  'doué',
  'brillant',
  'QI',
  'facile',
  'nul',
  'raté',
  'échec',
  'tu aurais dû',
  'dommage',
];

/** Whole word, any case, with feminine / plural forms (doué, douée, doués...). */
const forbiddenIn = (text: string) =>
  FORBIDDEN.filter((word) =>
    new RegExp(`(?<!\\p{L})${word}(?:e|s|es)?(?!\\p{L})`, 'iu').test(text),
  );

const EMOJI = /\p{Extended_Pictographic}|\u{FE0F}/u;

const allMessages = Object.values(MESSAGES).flatMap((s) => s.messages);

/** Deterministic random: cycles through the given values. */
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
};

describe('Sax messages (SAX.md rules)', () => {
  it('the checker catches forbidden words and emojis', () => {
    expect(forbiddenIn('Tu es douée !')).toEqual(['doué']);
    expect(forbiddenIn('Quel génie')).toEqual(['génie']);
    expect(forbiddenIn('Qui a trouvé ?')).toEqual([]);
    expect(forbiddenIn('Difficile, mais tu as tenu.')).toEqual([]);
    expect(EMOJI.test(`Bravo ${String.fromCodePoint(0x1f389)}`)).toBe(true);
  });

  it('no message contains a forbidden word', () => {
    const offenders = allMessages
      .map((m) => ({ text: m.text, words: forbiddenIn(m.text) }))
      .filter((o) => o.words.length > 0);
    expect(offenders).toEqual([]);
  });

  it('no message contains an emoji', () => {
    expect(allMessages.filter((m) => EMOJI.test(m.text)).map((m) => m.text)).toEqual([]);
  });

  it('the [H] marker never leaks into the text', () => {
    expect(allMessages.filter((m) => m.text.includes('[H]'))).toEqual([]);
  });

  it('no emoji anywhere in the app source (texts, buttons, notifications)', () => {
    const root = join(import.meta.dirname, '..', '..');
    const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) =>
      /\.tsx?$/.test(f),
    );
    const offenders = files.filter((f) => EMOJI.test(readFileSync(join(root, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('sax.say', () => {
  it('returns a message of the situation and Sax mood', () => {
    const sax = createSax({ random: () => 0 });
    expect(sax.say('wrong')).toEqual({ text: MESSAGES.wrong.messages[0]?.text, mood: 'oops' });
    expect(sax.say('struggle')?.mood).toBe('encourage');
    expect(sax.say('comeback')?.mood).toBe('neutral');
  });

  it('fills the variables', () => {
    const sax = createSax({ random: () => 0 });
    expect(sax.say('endHigh', { score: 85 })?.text).toBe('85 % ! Ta régularité se voit.');
  });

  it('only picks messages whose variables are all given', () => {
    const sax = createSax({ random: Math.random });
    for (let i = 0; i < 30; i++) {
      const said = sax.say('progress', { before: 4, after: 7 });
      expect(said?.text).toBe('Ton record de série est passé de 4 à 7.');
    }
  });

  it('repeats only when a single line fits (rather than staying silent)', () => {
    const sax = createSax();
    expect(sax.say('combo10')?.text).toBe(sax.say('combo10')?.text);
  });

  it('never says the same message twice in a row', () => {
    const sax = createSax({ random: () => 0 });
    let previous = '';
    for (let i = 0; i < 50; i++) {
      const text = sax.say('correct')?.text ?? '';
      expect(text).not.toBe(previous);
      previous = text;
    }
  });

  it('alternates funny and plain messages', () => {
    const sax = createSax({ random: sequence(0.1, 0.7, 0.4, 0.9) });
    const funny = (text?: string) => MESSAGES.wrong.messages.find((m) => m.text === text)?.humour;
    const kinds = Array.from({ length: 8 }, () => funny(sax.say('wrong')?.text) ?? false);
    kinds.slice(1).forEach((k, i) => expect(k).not.toBe(kinds[i]));
  });

  it('during a full test, only plain messages', () => {
    const sax = createSax({ random: Math.random });
    for (let i = 0; i < 50; i++) {
      const text = sax.say('wrong', {}, { fullTest: true })?.text;
      expect(MESSAGES.wrong.messages.find((m) => m.text === text)?.humour).toBe(false);
    }
  });

  it('returns null when no message fits (combo is funny only, so silent in a full test)', () => {
    const sax = createSax();
    expect(sax.say('combo3', {}, { fullTest: true })).toBeNull();
  });
});

describe('answerSituation (priority: comeback > combo > difficulty 3 > fast > correct)', () => {
  const right = {
    correct: true as const,
    afterMistake: false,
    combo: 1,
    difficulty: 1,
    seconds: 12,
  };

  it('plain correct answer', () => {
    expect(answerSituation(right)).toEqual(['correct']);
  });

  it('orders every matching situation by priority', () => {
    expect(
      answerSituation({ ...right, afterMistake: true, combo: 5, difficulty: 3, seconds: 4 }),
    ).toEqual(['rebound', 'combo5', 'hard', 'fast', 'correct']);
    expect(answerSituation({ ...right, combo: 10, seconds: 4 })).toEqual([
      'combo10',
      'fast',
      'correct',
    ]);
  });

  it('combo only on 3, 5 and 10; fast means under 8 s', () => {
    expect(answerSituation({ ...right, combo: 4, seconds: 8 })).toEqual(['correct']);
  });

  it('wrong answers: struggle after 2 mistakes in a row, hidden explanation when anonymous', () => {
    const wrong = { correct: false as const, mistakesInRow: 1, anonymous: false };
    expect(answerSituation(wrong)).toEqual(['wrong']);
    expect(answerSituation({ ...wrong, anonymous: true })).toEqual(['wrongAnonymous']);
    expect(answerSituation({ ...wrong, mistakesInRow: 2 })).toEqual(['struggle', 'wrong']);
  });

  it('sax.react falls back down the priority list (full test: combo is skipped)', () => {
    const sax = createSax({ random: () => 0 });
    const said = sax.react({ ...right, combo: 3, difficulty: 3 }, { fullTest: true });
    expect(MESSAGES.hard.messages.map((m) => m.text)).toContain(said?.text);
    expect(sax.react({ ...right, combo: 3 })?.text).toBe(MESSAGES.combo3.messages[0]?.text);
  });
});

describe('endSituation: Sax at the end of a session', () => {
  it('a new level first', () => {
    expect(endSituation({ percent: 40, mistakes: 6, leveledUp: true, level: 4 })).toEqual({
      situation: 'levelUp',
      vars: { n: 4, score: 40, mistakes: 6 },
    });
  });
  it('then by score: 80 % and more, 50 to 79 %, under 50 %', () => {
    const at = (percent: number) =>
      endSituation({ percent, mistakes: 2, leveledUp: false, level: 1 }).situation;
    expect([at(100), at(80), at(79), at(50), at(49), at(0)]).toEqual([
      'endHigh',
      'endHigh',
      'endMid',
      'endMid',
      'endLow',
      'endLow',
    ]);
  });
});

describe('homeSituation: Sax on the home screen', () => {
  it('a full week, a streak, or a warm welcome', () => {
    expect(homeSituation(14).situation).toBe('streakWeek');
    expect(homeSituation(5)).toEqual({ situation: 'streak', vars: { n: 5 } });
    expect(homeSituation(1).situation).toBe('comeback');
    expect(homeSituation(0).situation).toBe('comeback');
  });
});

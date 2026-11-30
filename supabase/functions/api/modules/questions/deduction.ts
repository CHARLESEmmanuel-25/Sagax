import type { Difficulty } from '@sagax/shared';
import type { Draft } from './draft.ts';
import { int, shuffle, type Rng } from './rng.ts';

const NAMES = [
  'Alice',
  'Bruno',
  'Chloé',
  'David',
  'Emma',
  'Farid',
  'Gaëlle',
  'Hugo',
  'Inès',
  'Jules',
  'Karim',
  'Léa',
  'Malik',
  'Nora',
  'Oscar',
  'Paula',
];

const ORDINAL = ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième'];

/** Race puzzles: consecutive-pair statements fully determine the order. */
export function deduction(difficulty: Difficulty, rng: Rng): Draft {
  const size = difficulty === 3 ? 5 : 4;
  const order = shuffle(rng, NAMES).slice(0, size);
  let statements = order
    .slice(1)
    .map((name, i) =>
      difficulty > 1 && rng() < 0.5
        ? `${name} arrive après ${order[i]}.`
        : `${order[i]} arrive avant ${name}.`,
    );
  if (difficulty > 1) statements = shuffle(rng, statements);

  const position = difficulty === 1 ? 1 : difficulty === 2 ? int(rng, 1, 4) : int(rng, 2, 4);
  const answer = order[position - 1]!;
  const question =
    difficulty === 1 ? 'Qui arrive en premier ?' : `Qui arrive en position ${position} ?`;

  return {
    prompt: `Course : ${statements.join(' ')} ${question}`,
    answer,
    distractors: shuffle(
      rng,
      order.filter((n) => n !== answer),
    ),
    explanation: `Ordre d'arrivée : ${order.join(', ')}. ${answer} arrive donc ${position === 1 ? 'en premier' : `en ${ORDINAL[position - 1]} position`}.`,
  };
}

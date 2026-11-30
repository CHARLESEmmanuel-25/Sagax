import type { Difficulty } from '@sagax/shared';
import type { Draft } from './draft.ts';
import { pick, shuffle, type Rng } from './rng.ts';

type Pair = readonly [string, string];

const SYNONYMS: Pair[] = [
  ['rapide', 'véloce'],
  ['content', 'joyeux'],
  ['débuter', 'commencer'],
  ['habile', 'adroit'],
  ['calme', 'serein'],
  ['briser', 'casser'],
  ['effrayé', 'apeuré'],
  ['immense', 'gigantesque'],
  ['erreur', 'faute'],
  ['bâtir', 'construire'],
  ['maison', 'demeure'],
  ['triste', 'mélancolique'],
  ['fatigué', 'épuisé'],
  ['riche', 'fortuné'],
  ['scruter', 'observer'],
  ['célèbre', 'renommé'],
  ['bizarre', 'étrange'],
  ['tenace', 'obstiné'],
  ['désordre', 'pagaille'],
  ['éphémère', 'passager'],
  ['aider', 'secourir'],
  ['réfléchir', 'méditer'],
  ['parler', 'discourir'],
  ['frugal', 'sobre'],
];

const ANTONYMS: Pair[] = [
  ['généreux', 'avare'],
  ['audacieux', 'timide'],
  ['abondant', 'rare'],
  ['fragile', 'solide'],
  ['ancien', 'moderne'],
  ['accepter', 'refuser'],
  ['augmenter', 'diminuer'],
  ['optimiste', 'pessimiste'],
  ['loyal', 'perfide'],
  ['précis', 'vague'],
  ['modeste', 'orgueilleux'],
  ['paresseux', 'travailleur'],
  ['clair', 'obscur'],
  ['agité', 'paisible'],
  ['simple', 'compliqué'],
  ['concret', 'abstrait'],
  ['lent', 'prompt'],
  ['réussir', 'échouer'],
  ['autoriser', 'interdire'],
  ['admirer', 'mépriser'],
];

const ANALOGIES: { relation: string; pairs: Pair[] }[] = [
  {
    relation: "l'outil et le métier qui l'utilise",
    pairs: [
      ['scalpel', 'chirurgien'],
      ['pinceau', 'peintre'],
      ['truelle', 'maçon'],
      ['rabot', 'menuisier'],
      ['stéthoscope', 'médecin'],
      ['ciseaux', 'coiffeur'],
    ],
  },
  {
    relation: "l'animal et son petit",
    pairs: [
      ['chien', 'chiot'],
      ['chat', 'chaton'],
      ['vache', 'veau'],
      ['cheval', 'poulain'],
      ['mouton', 'agneau'],
      ['poule', 'poussin'],
    ],
  },
  {
    relation: 'le pays et sa capitale',
    pairs: [
      ['France', 'Paris'],
      ['Italie', 'Rome'],
      ['Espagne', 'Madrid'],
      ['Japon', 'Tokyo'],
      ['Canada', 'Ottawa'],
      ['Portugal', 'Lisbonne'],
    ],
  },
  {
    relation: "l'animal et son abri",
    pairs: [
      ['abeille', 'ruche'],
      ['oiseau', 'nid'],
      ['lapin', 'terrier'],
      ['cochon', 'porcherie'],
      ['ours', 'tanière'],
      ['araignée', 'toile'],
    ],
  },
];

function synonym(rng: Rng): Draft {
  const [word, answer] = shuffle(rng, pick(rng, SYNONYMS));
  const others = SYNONYMS.filter((p) => !p.includes(word!)).map((p) => pick(rng, p));
  return {
    prompt: `Quel mot a le même sens que « ${word} » ?`,
    answer: answer!,
    distractors: shuffle(rng, others),
    explanation: `« ${word} » et « ${answer} » ont le même sens.`,
  };
}

function antonym(rng: Rng): Draft {
  const [word, answer] = shuffle(rng, pick(rng, ANTONYMS));
  // A synonym-looking trap is avoided: distractors come from unrelated pairs.
  const others = ANTONYMS.filter((p) => !p.includes(word!)).map((p) => pick(rng, p));
  return {
    prompt: `Quel mot est le contraire de « ${word} » ?`,
    answer: answer!,
    distractors: shuffle(rng, others),
    explanation: `« ${answer} » est le contraire de « ${word} ».`,
  };
}

function analogy(rng: Rng): Draft {
  const group = pick(rng, ANALOGIES);
  const [[a, b], [c, d], ...rest] = shuffle(rng, group.pairs) as [Pair, Pair, ...Pair[]];
  const otherGroup = pick(
    rng,
    ANALOGIES.filter((g) => g !== group),
  );
  return {
    prompt: `« ${a} » est à « ${b} » ce que « ${c} » est à… ?`,
    answer: d,
    distractors: [...rest.slice(0, 2).map((p) => p[1]), pick(rng, otherGroup.pairs)[1]],
    explanation: `Même relation, ${group.relation} : « ${a} » → « ${b} », donc « ${c} » → « ${d} ».`,
  };
}

const BY_LEVEL = { 1: synonym, 2: antonym, 3: analogy } as const;

export const verbal = (difficulty: Difficulty, rng: Rng): Draft => BY_LEVEL[difficulty](rng);

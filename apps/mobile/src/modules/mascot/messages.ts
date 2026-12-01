// Sax's lines, per situation. Source of truth: SAX.md (section 3).
// `humour: true` replaces the [H] marker of SAX.md: it only sorts the lines, it is never shown.
// No emoji here or anywhere in the app: Sax's mood and animations carry the emotion.

export type Mood = 'joy' | 'thinking' | 'encourage' | 'oops' | 'neutral';

export type Message = { text: string; humour: boolean };

const plain = (text: string): Message => ({ text, humour: false });
const funny = (text: string): Message => ({ text, humour: true });

export const MESSAGES = {
  correct: {
    mood: 'joy',
    messages: [
      plain('Bien vu !'),
      plain('Tu as trouvé la règle.'),
      plain('Exact, belle logique.'),
      funny('Bonne réponse. Je note ça dans mon carnet secret des exploits.'),
      funny('Exact ! La question repart bredouille.'),
      funny("Juste ! Ma tête vient de grandir d'un millimètre, je le sens."),
      funny('Bonne méthode. Je la vole, si ça ne te dérange pas.'),
    ],
  },
  /** Correct in under 8 seconds. */
  fast: {
    mood: 'joy',
    messages: [
      plain("Rapide et juste, l'entraînement paie."),
      funny("Tu as répondu avant que j'aie fini de lire. Je suis vexé."),
      funny("Ça, c'est le réflexe de quelqu'un qui s'entraîne."),
      funny("Attends, j'ai pas eu le temps de faire « hmm »."),
    ],
  },
  /** Correct at difficulty 3. */
  hard: {
    mood: 'joy',
    messages: [
      plain("Celle-là était coriace, et tu ne l'as pas lâchée."),
      funny('Cette question se croyait imbattable. Elle vient de prendre une leçon.'),
      funny("Question niveau boss, réponse juste. Je dois m'asseoir."),
      funny("Même moi, j'ai dû la relire deux fois. Respect."),
    ],
  },
  combo3: {
    mood: 'joy',
    messages: [funny("3 d'affilée ! Tu chauffes, attention aux étincelles.")],
  },
  combo5: {
    mood: 'joy',
    messages: [funny("5 d'affilée ! Je commence à danser, désolé pour les voisins.")],
  },
  combo10: {
    mood: 'joy',
    messages: [funny("10 D'AFFILÉE ! J'appelle les cubes pour faire la fête.")],
  },
  wrong: {
    mood: 'oops',
    messages: [
      plain("Pas encore ! Regarde l'explication, elle vaut de l'or."),
      plain("Celle-là, tu l'auras la prochaine fois."),
      funny('Ah, le piège classique. Je suis tombé dedans aussi… hier… trois fois.'),
      funny('Cette question était fourbe. On la dénonce ?'),
      funny(
        "Erreur détectée. Bonne nouvelle : c'est comme ça qu'on apprend. Mauvaise nouvelle : je l'ai vue.",
      ),
      funny('Oups ! Le cerveau a pris un raccourci. On lui montre le bon chemin ?'),
      funny("Pas grave. Une erreur à l'entraînement, c'est une erreur de moins le jour J."),
    ],
  },
  /** Wrong answer for an anonymous player, who cannot see the explanation. */
  wrongAnonymous: {
    mood: 'oops',
    messages: [
      funny(
        "Pas encore ! L'explication est cachée derrière ton compte. Comme un trésor, mais en mieux.",
      ),
    ],
  },
  /** Two or three mistakes in a row (adaptive difficulty goes down a notch). */
  struggle: {
    mood: 'encourage',
    messages: [
      plain('Respire, on ralentit un peu.'),
      plain("Les meilleurs prennent leur temps. Lis bien l'énoncé."),
      funny("Les questions se sont liguées contre toi. Je t'en envoie une plus sympa."),
      funny('Pause café mentale ? Non ? Bon, une plus douce alors.'),
    ],
  },
  /** Correct right after a mistake: the biggest praise of the session. */
  rebound: {
    mood: 'joy',
    messages: [
      plain('Le rebond ! Voilà ce qui fait progresser.'),
      plain("Tu t'es trompé, tu as compris, tu as réussi. Parfait."),
      funny("Tombé, relevé, réussi. Je pleure un peu, c'est beau."),
      funny('La revanche est un plat qui se mange en 8 secondes.'),
      funny("Erreur, puis bonne réponse : c'est la recette officielle du progrès."),
    ],
  },
  /** End of session, 80 % or more. */
  endHigh: {
    mood: 'joy',
    messages: [
      plain('{score} % ! Ta régularité se voit.'),
      funny('{score} % ! Je vais devoir agrandir mon étagère à médailles.'),
      funny('{score} %. Les questions demandent un temps mort.'),
    ],
  },
  /** End of session, 50 to 79 %. */
  endMid: {
    mood: 'encourage',
    messages: [
      plain('{score} %, et {mistakes} pièges de plus que tu connais maintenant.'),
      funny("{score} % ! Et {mistakes} pièges démasqués. Ils ne t'auront plus."),
      plain('Bonne séance. Revois les explications et la prochaine sera meilleure.'),
    ],
  },
  /** End of session, under 50 %. */
  endLow: {
    mood: 'encourage',
    messages: [
      plain("Séance difficile, mais tu es allé au bout. C'est ce qui compte."),
      funny("Séance musclée ! Ton cerveau a fait du sport, il a le droit d'être fatigué."),
      funny('Les questions ont gagné cette manche. Elles ne gagneront pas le match.'),
    ],
  },
  /** Progress, compared with the player only. Each line needs its own variables. */
  progress: {
    mood: 'joy',
    messages: [
      plain("+{gain} % en {category} depuis {period}. Tu t'améliores !"),
      plain('Ton record de série est passé de {before} à {after}.'),
      funny(
        "Le toi d'il y a {days} jours faisait {before} %. Il est jaloux : aujourd'hui, c'est {after} %.",
      ),
    ],
  },
  streak: {
    mood: 'joy',
    messages: [
      plain("{n} jours d'affilée. C'est comme ça qu'on progresse."),
      funny("{n} jours d'affilée ! Même mon réveil est moins régulier que toi."),
    ],
  },
  /** Exactly 7 days in a row. */
  streakWeek: {
    mood: 'joy',
    messages: [
      funny("Une semaine complète ! L'habitude s'installe, elle a même pris une brosse à dents."),
    ],
  },
  levelUp: {
    mood: 'joy',
    messages: [
      plain("Niveau {n} ! Ce sont tes {questions} questions qui t'ont amené ici."),
      funny('Niveau {n} ! Ma tête grandit. Il va falloir que je change de bonnet.'),
      funny('Niveau {n}. Je ne passe plus les portes, mais je suis fier.'),
    ],
  },
  /** Back after a break: neutral, never sad. */
  comeback: {
    mood: 'neutral',
    messages: [
      plain('Content de te revoir ! On reprend en douceur ?'),
      plain('Nouvelle séance, nouveau départ.'),
      funny("Te revoilà ! J'ai gardé ta place au chaud."),
    ],
  },
  beforeFullTest: {
    mood: 'encourage',
    messages: [
      plain("Pas de stress : c'est un entraînement, pas le vrai test."),
      plain('Prends ton temps sur chaque question.'),
      funny("Mode concentration activé. Je me tais. Enfin, j'essaie."),
    ],
  },
} as const satisfies Record<string, { mood: Mood; messages: readonly Message[] }>;

export type Situation = keyof typeof MESSAGES;

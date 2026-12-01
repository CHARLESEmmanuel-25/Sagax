# Sagax

Monte d'un niveau chaque jour.

**Sagax** vient du latin *sagax* : « qui a le flair fin, perspicace » (d'où « sagace »). L'app iPhone entraîne aux tests d'aptitude de recrutement (logique, verbal, calcul, déduction) comme un jeu quotidien.

**Direction artistique : des cubes joyeux.** Des cubes isométriques bleu électrique empilés en escalier, ponctués d'or et de violet électrique, sur une grille très légère et un fond blanc. Trois couleurs, pas une de plus. Le volume et la grille gardent le côté précis d'un vrai test ; les couleurs gaies, les coins ronds et Sax le rendent joyeux. On doit avoir envie de sourire en ouvrant l'app. Des mécaniques de Duolingo, on garde une couleur héroïne, des couleurs de sens fixes et des boutons qu'on a envie d'enfoncer (ici, en vraie 3D).

**La métaphore : l'escalier de cubes.** Chaque cube est une compétence acquise, chaque marche un niveau. La progression se lit en volume, de bas en haut. Pas de logo dessiné pour l'instant : le nom s'écrit en Rubik ExtraBold, couleur `ink`.

## Principes

1. **Trois couleurs, chacune avec un rôle psychologique.** Bleu (confiance), or (victoire), violet (curiosité). Tout le reste est neutre (blanc, gris, encre). Chaque couleur a des teintes (`-soft`, `-deep`) qui comptent comme elle.
2. **Bleu partout où ça avance.** Le bleu électrique est l'héroïne : bouton principal, barre d'XP, bonne réponse, cubes. Dans le doute : bleu.
3. **Tout a du volume.** Boutons, réponses et cubes ont une épaisseur de 4 px dessous. Au toucher, ils s'enfoncent.
4. **La donnée en mono.** Chrono, XP, scores et compteurs en JetBrains Mono.
5. **L'or pour la victoire.** Tout ce qui se gagne, et seulement ça : XP, série, médailles, coffre, niveau. Comme une médaille d'or, il garde sa valeur parce qu'il est rare.
6. **Le violet pour les « oups ».** Jamais de rouge : la recherche montre qu'un simple aperçu de rouge avant un test fait baisser les performances. Le violet électrique, complémentaire de l'or, dit « essaie encore », Sax fait une tête rigolote, et lire l'astuce rapporte de l'XP.

## Couleurs

Chaque couleur est choisie pour un effet précis sur le joueur. La psychologie des couleurs reste un domaine aux preuves inégales : l'effet le mieux documenté est celui du rouge sur les tests, que nous évitons. Le reste repose sur des codes culturels forts (l'or = la victoire) et sur la cohérence : une couleur, un sens, toujours.


| Couleur | Tokens | Sens |
| --- | --- | --- |
| 1. Bleu `#3366f0` | `bleu`, `bleu-deep`, `bleu-soft`, `bleu-text`, `on-bleu` | Action, progrès, bonne réponse, sélection |
| 2. Or `#ffbf1f` | `or`, `or-deep`, `or-soft` | Victoire : XP, série, médailles, Sax |
| 3. Violet `#a174ff` | `violet`, `violet-deep`, `violet-soft` | Curiosité : erreurs fun, cubes à retravailler |
| Neutres | `fond`, `surface`, `surface-2`, `trait`, `gris-top`, `gris-side`, `ink`, `ink-muted` | Fond, cartes, texte |

Règles :

- **Jamais une quatrième couleur**, même pour une illustration ou une médaille.
- **Un bouton bleu plein par écran**, avec `extrude-bleu`. Les autres : blancs, bordure `trait`, `extrude-soft`.
- **Sens fixes** : bleu = juste et progrès, or = victoire, violet = oups. Jamais échangés.
- **Jamais la couleur seule** pour juste / faux : texte, icône et Sax réagissent aussi.
- Petit texte bleu : `bleu-text` ; petit texte violet : `violet-deep`.

## Les erreurs, version fun

Se tromper fait partie du jeu. Une erreur doit faire sourire, pas stresser.

- **Panneau « Oups »** : fond `violet-soft`, bordure `violet`, Sax en expression « oups » (grands yeux, petite bouche ronde, oreille pliée).
- **Phrases tournantes**, jamais les mêmes deux fois de suite : « Oups ! Même les renards se trompent. », « Presque ! Sax a failli y croire. », « Raté de peu. Voici l'astuce. », « Pas grave, c'est comme ça qu'on apprend. »
- **L'astuce plutôt que la correction** : une carte blanche titrée « L'astuce », la bonne réponse en gras, la méthode en une ligne.
- **+2 XP de curiosité** quand on lit l'astuce : se tromper puis comprendre rapporte aussi.
- **La réponse fausse tremble une fois** (moins de 300 ms), puis passe en violet. Aucun son d'échec.
- Les questions ratées deviennent des **cubes violets « à retravailler »** dans l'escalier, que la séance du jour transforme en cubes bleus.

## Typographie

Trois familles Google Fonts gratuites :

- **Rubik** (titres, énoncés) : coins légèrement arrondis, ronde et joyeuse sans être enfantine (`display`, `titre`, `question`).
- **Inter** (texte, boutons) : `corps`, `label`.
- **JetBrains Mono** (données) : `chiffre`, `data`, `legende`. Chrono, XP, « Q 03/10 », catégories.

Pas de capitales en série sauf les étiquettes mono courtes. Rien sous 13 px.

## Formes et volume

- Coins arrondis : `radius-xs` 8, `radius-sm` 14 (boutons), `radius-md` 20 (cartes). `radius-app` seulement pour l'icône.
- **Épaisseur 3D** : 4 px vers le bas, en `bleu-deep` sous le bleu, en `trait` sous le blanc, en `or-deep` sous le jaune. Au toucher, l'élément descend de 4 px, épaisseur à 0.
- Cartes : `surface`, bordure 2 px `trait`. Pas d'ombre floue.
- Grille d'espacement de 4 px ; la grille d'illustration a un pas de `space-10` (40 px).
- Zones tactiles d'au moins 48 px.

## Illustrations

1. **Grille** très légère `trait` sur `fond`, pas de 40 px.
2. **Cubes isométriques** : face avant `bleu` (acquis) ou `violet` (à retravailler), dessus `gris-top`, côté `gris-side`.
3. **Blocs plats `or`** posés dans les cases de la grille, et le cube du sommet en `or` (récompense).
4. **Confettis** : petits losanges `or` autour d'une réussite.
5. **Sax**, le renard-cube, souvent debout sur l'escalier.

## Éléments clés

- **Bouton principal** : `bleu`, texte `on-bleu`, `radius-sm`, 56 px, `extrude-bleu`.
- **Bouton de réponse** : `surface`, bordure 2 px `trait`, `extrude-soft`. Choisi : `bleu-soft` + bordure `bleu`. Juste : `bleu` plein, texte blanc. Faux : `violet-soft` + bordure `violet`, `extrude-violet`.
- **Barre d'XP** : segments `bleu` pleins, `surface-2` vides, valeur en `data`.
- **Pastille de série** : flamme sur `or`, `extrude-or`.
- **Médaille** : petit cube isométrique `or` sur carte `or-soft` ; à obtenir : cube en pointillés gris.
- **Sax** : tête `bleu` (+5 % par niveau), oreilles et pattes `bleu-deep`, corps `or`, joues et queue `violet`, museau blanc. Expressions : neutre, joie, réfléchit, encourage, oups.

## Composants

Le bundle `window.Sagax` (React 18) fournit 8 composants, chacun avec sa fiche et son aperçu :

| Composant | Rôle |
| --- | --- |
| `Button` | Bouton à enfoncer : `primary` (un par écran), `secondary`, `or` (récompenses) |
| `Answer` | Réponse numérotée 1-4 : `idle`, `selected`, `correct`, `wrong` |
| `QuestionCard` | Carte d'énoncé avec catégorie et difficulté |
| `Chip` | Étiquette mono : série, XP, niveau, compteurs |
| `SegmentBar` | Barre de progression en segments |
| `OopsPanel` | Panneau d'erreur fun : Sax « oups », astuce, +2 XP curiosité |
| `Medal` | Médaille cube or, ou à obtenir |
| `Sax` | La mascotte, `level` 1-10 (tête +5 %/niveau) et `mood` |

## Ton et écriture

- **Tutoiement**, direct et précis, comme un coach exigeant mais bienveillant.
- Phrases courtes, verbes d'action, chiffres exacts : « +15 XP », « 12 jours », « 00:42 ».
- « Bonne réponse ! » / « Oups ! Même les renards se trompent. » (voir Les erreurs, version fun)
- Jamais « échec », « nul », « raté ». « Ta série s'arrête à 12 jours. On repart ? »
- Pas d'émoji.
- Mention obligatoire sur l'accueil et les résultats : « Score d'entraînement indicatif : ce n'est pas un test de QI officiel. »

## Mouvement

Mécanique et net, moins de 300 ms : un bouton qui s'enfonce dans son épaisseur, un cube qui tombe et se pose sur l'escalier à la montée de niveau, un segment d'XP qui se remplit. Une animation par action, coupée si « Réduire les animations » est activé.

## Accessibilité

- Texte à 4.5:1 minimum dans les deux thèmes (blanc sur `bleu` : 4.88:1 ; `ink` sur `fond` : 17.8:1).
- Anneau de focus de 3 px en `bleu`, décalé de 2 px.
- Réponses au clavier (1 à 4) sur iPad et Mac.

## Inspirations

- **Référence visuelle** fournie : illustration éditoriale tech (cubes isométriques bleus et gris granuleux, grille), rendue joyeuse avec trois couleurs et des coins ronds.
- **Mécaniques de Duolingo** ([principes couleur](https://design.duolingo.com/identity/color), [synthèse de leur design system](https://open-design.ai/systems/duolingo/)) : couleur héroïne, couleurs de sens fixes, boutons à enfoncer, bonne réponse jamais par la couleur seule. On ne reprend ni leur vert, ni leur mascotte, ni leurs polices.

## Questions ouvertes

- Vérifier la disponibilité de « Sagax » (INPI, App Store, nom de domaine).
- Logo et icône d'app (piste : un cube isométrique bleu sur fond `encre`, ou trois cubes en escalier).
- Texture grain : la produire en image (plus fidèle) ou en code (plus léger) dans l'app.

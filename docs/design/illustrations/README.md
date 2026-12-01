# Illustrations Sagax (SVG)

Toutes les illustrations sont en SVG, sans police ni image externe. Elles n'utilisent que les couleurs de la charte.

## Sax, la mascotte : `sax/`

Les fichiers sont nommés `sax-<humeur>-n<niveau>.svg` : 5 humeurs × 10 niveaux = 50 fichiers.

| Humeur | Quand l'afficher |
| --- | --- |
| `neutre` | Par défaut (accueil, progression) |
| `joie` | Bonne réponse, résultat, médaille, niveau gagné |
| `pense` | Pendant une question, chargement |
| `encourage` | Rappel, série en danger, invitation à continuer |
| `oups` | Écran « Oups » après une erreur |

- La tête grandit de 5 % par niveau (niveau 1 à 10). Le niveau affiché vient du back (`level`), et au-delà de 10 on garde `n10`.
- Les 50 fichiers ont tous la même toile (159 × 206). Sax reste donc à la même place quand sa tête grandit, et on peut changer de fichier sans décalage.
- Taille d'affichage conseillée : 80 à 160 px de haut, en gardant le ratio.

## Escaliers et médailles : `escaliers/`

| Fichier | Écran |
| --- | --- |
| `escalier-bienvenue.svg` | Bienvenue (Sax se pose sur la 2e marche en partant de la gauche) |
| `escalier-accueil.svg` | Accueil (escalier de progression, Sax en haut) |
| `escalier-premium.svg` | Premium |
| `medaille-obtenue.svg` | Médaille obtenue (cube or) |
| `medaille-verrouillee.svg` | Médaille pas encore obtenue (cube en pointillés) |

## Utilisation dans l'app (Expo)

Utilise `react-native-svg` et `react-native-svg-transformer` pour importer les fichiers comme composants : `import SaxJoie1 from './sax/sax-joie-n01.svg'`. Demande l'accord avant d'ajouter ces deux dépendances.

Pour Sax, expose un seul composant `<Sax mood level size />` dans le module `mascot`, qui choisit le bon fichier.

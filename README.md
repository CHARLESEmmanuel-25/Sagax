
# Sagax — instructions pour Claude Code

## Le projet en bref

Sagax est une app iPhone d'entraînement aux tests d'aptitude utilisés en recrutement (suites logiques, raisonnement verbal, calcul, déduction), construite comme un jeu quotidien à la Duolingo : séries de jours, XP, niveaux, médailles et une mascotte, **Sax** (un renard-cube dont la tête grandit de 5 % par niveau).

Objectif immédiat : **le MVP**, à soumettre sur l'App Store rapidement.

Documents de référence (à lire avant une tâche qui les concerne) :
- Cahier des charges, backlog (US01 à US36) et cas d'utilisation (UC01 à UC10) : https://claude.ai/artifact/6pkWs7oACN6aCvvTjJWaHq
- Charte graphique et composants : https://claude.ai/artifact/74up24yspf5eUMLGHfRpn7
- Maquettes des écrans du MVP : https://claude.ai/artifact/C28tnmzH3du9YBpJd3Genb

## Mot d'ordre : keep it simple

C'est une petite app. On veut un code léger, rapide et lisible, pas une architecture d'entreprise.

- Pas de microservices, pas de RabbitMQ, pas de Redis, pas de Kubernetes, pas de Docker en production.
- Pas d'abstraction « au cas où » : on n'en crée une que lorsqu'un deuxième usage réel existe.
- Le moins de dépendances possible. **Demande avant d'ajouter une bibliothèque.**
- Si une solution simple et une solution « propre mais lourde » s'opposent, choisis la simple et signale le compromis.
- Avance par petites étapes testables, une fonctionnalité du backlog à la fois.

## Architecture voulue

Un **monolithe léger et modulaire**. Le front consomme le back, et le back porte la logique.

```
App iPhone (Expo, React Native)
   │  HTTPS, en-tête x-request-id
   ▼
Back : UNE seule Supabase Edge Function « api » (Hono)
   = le monolithe modulaire + bus d'événements interne + module tracer
   │
   ▼
Supabase : PostgreSQL + Auth (anonyme, puis Apple / Google / e-mail)
```

### Répartition des rôles
- **Back** : génère les questions par lots (avec bonne réponse et explication), calcule XP, niveaux, série, objectif du jour et médailles, fait foi sur la progression, fournit les règles du jeu.
- **Front** : affiche. Au début d'une séance, il demande le lot de questions (10 pour une séance, environ 30 pour un Sprint, 20 pour un test complet). Il compare la réponse du joueur à celle reçue pour afficher « juste / faux » sans appel réseau. Il **montre ou floute les explications** selon que le joueur est inscrit ou non. En fin de séance, il envoie les réponses et affiche le bilan renvoyé par le back.
- **Pas de cache ni de logique de jeu côté front** pour l'instant.

### Utilisateurs
- Aucune inscription pour commencer : un **profil anonyme** Supabase est créé au premier lancement.
- L'inscription (Apple en premier, puis Google, e-mail) **rattache** le profil anonyme au compte, sans perte de données.
- Sans compte : score et réussite par catégorie visibles, explications floutées. Avec compte : explications et suivi de progression.
- Suppression du compte possible depuis l'app (obligatoire pour Apple).

## Structure du dépôt

```
apps/mobile/                 App Expo (TypeScript, Expo Router)
  src/modules/<module>/      un dossier par module, API publique dans index.ts
supabase/
  functions/api/             le monolithe (Hono)
    index.ts                 point d'entrée : routes HTTP uniquement
    modules/<module>/        un dossier par module, API publique dans index.ts
    core/                    bus d'événements, configuration, erreurs
  migrations/                migrations SQL
packages/shared/             types partagés du contrat d'API (rien d'autre)
```

### Modules du back
| Module | Rôle | Backlog |
| --- | --- | --- |
| `core` | Bus d'événements en mémoire, config, erreurs | — |
| `tracer` | Logs, traces, erreurs, événements produit (voir plus bas) | F36 |
| `identity` | Profil anonyme, rattachement au compte, suppression | F06 à F09 |
| `questions` | Générateur (4 catégories, 3 niveaux), difficulté adaptative | F10, F11 |
| `game` | Séances : séance du jour, Sprint, test complet, entraînement | F15 à F19 |
| `engagement` | XP, niveaux, série, objectif du jour, médailles, état de Sax | F20 à F24 |
| `progress` | Historique, statistiques, compte à rebours, plan | F26 à F29 |
| `entitlements` | Droits Premium, quota de tests complets gratuits | F30 à F33 |

### Modules du front
`api` (client HTTP unique), `auth`, `onboarding`, `game`, `engagement`, `mascot` (Sax), `progress`, `paywall`, `reminders` (notification locale quotidienne), `settings`, `tracer`, `ui` (composants de la charte).

### Règles de modularité
1. Chaque module expose **une seule API publique** (`index.ts`). Tout le reste est privé.
2. **Aucun module n'importe l'intérieur d'un autre module.** Une règle ESLint `no-restricted-imports` l'interdit.
3. Les modules communiquent de deux façons seulement :
   - **par événements** sur le bus de `core` pour les réactions. Exemple : `game` publie `session.completed`, puis `engagement` calcule XP, série et médailles ;
   - **par l'API publique** d'un autre module pour les questions directes. Exemple : demander le niveau actuel.
4. Chaque module possède ses tables (préfixées par son nom) et ne lit jamais celles d'un autre.
5. Le bus d'événements vit **à l'intérieur de chaque requête** : synchrone, en mémoire, sans file d'attente externe.

## Le module tracer (monitoring)

Un module central, utilisé par tous les autres via son interface. Les autres modules ne connaissent jamais l'outil qui est derrière.

Interface minimale :
```ts
tracer.span(name, attrs, fn)      // trace une opération (durée, succès, échec)
tracer.log(level, message, attrs) // log structuré : debug | info | warn | error
tracer.error(err, context)        // capture d'erreur avec son contexte
tracer.track(event, props)        // événement produit (installation, inscription, séance terminée, essai, abonnement)
```

Règles :
- Chaque requête reçoit un **`x-request-id`** généré par le front et repris par le back dans tous ses logs. On peut ainsi suivre un parcours de bout en bout.
- Chaque route HTTP et chaque gestionnaire d'événement est tracé automatiquement par un middleware ou un wrapper, sans code répété dans les modules.
- **MVP** : logs JSON structurés sur la sortie standard (visibles dans les logs Supabase), et console côté front en développement. Pas d'outil externe pour l'instant.
- Prévoir l'adaptateur pour brancher plus tard Sentry ou OpenTelemetry **sans toucher aux autres modules**.
- Un adaptateur **en mémoire** pour les tests : il permet de vérifier qu'une trace ou une erreur a bien été émise.
- **Aucune donnée personnelle dans les logs** : pas d'e-mail, pas de nom, identifiants anonymisés seulement.

## Tests

- Chaque module se teste **seul**, avec des doubles pour les autres modules et le tracer en mémoire.
- Le générateur de questions et les calculs d'engagement sont des **fonctions pures**, testées en priorité : chaque question doit avoir 4 réponses différentes et une seule juste.
- Un test de bout en bout par cas d'utilisation critique : UC01 (positionnement), UC02 (inscription), UC03 (séance du jour).
- Une fonctionnalité n'est terminée que si ses critères d'acceptation (dans le backlog) sont couverts par des tests.

## Technologies à utiliser

| Domaine | Choix |
| --- | --- |
| Langage | TypeScript strict, partout |
| App | Expo (React Native) + Expo Router |
| Compilation iOS | EAS Build (offre gratuite) |
| Back | Supabase Edge Functions (Deno) + Hono |
| Base de données | Supabase PostgreSQL, migrations SQL versionnées |
| Comptes | Supabase Auth : connexion anonyme, puis rattachement Apple / Google / e-mail |
| Connexion Apple | `expo-apple-authentication` |
| Validation des données | Zod (entrées et sorties de l'API) |
| Notifications | `expo-notifications` (rappel local, une fois par jour au maximum) |
| Achats in-app | Bibliothèque compatible Expo, **à choisir avec moi avant de l'installer** |
| Tests | Vitest (back et `packages/shared`), jest-expo (front, seulement si utile) |
| Qualité | ESLint + Prettier |

Charte à respecter côté front : trois couleurs seulement, bleu `#3366f0` (action, progrès, bonne réponse), or `#ffbf1f` (récompenses, série, Sax), violet `#a174ff` (erreurs, jamais de rouge), plus des neutres. Polices : Rubik (titres), Inter (texte), JetBrains Mono (chiffres). Textes de l'interface en français, au tutoiement. Code et noms techniques en anglais.

## Hors périmètre du MVP (ne pas construire)

Ligues, coffre surprise, accessoires de Sax, mode Survie, pub récompensée, Pass 30 jours, widget, partage LinkedIn, cache hors ligne côté front, file d'attente de messages.

## Git et GitHub

- **Ne jamais t'ajouter comme contributeur.** Pas de ligne `Co-Authored-By`, pas de mention « Generated with Claude Code » dans les commits, les descriptions de pull request ou le code.
- Les commits sont faits sous l'identité Git du propriétaire du dépôt, sans modifier la configuration Git.
- Messages de commit courts, au format conventionnel (`feat:`, `fix:`, `chore:`…).
- **Ne pousse rien et ne crée pas de pull request sans me le demander.**
- Ne commite jamais de secrets (clés Supabase, fichiers `.env`).
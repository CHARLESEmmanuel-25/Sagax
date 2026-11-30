# Backlog back

## 1. Squelette

- [x] npm workspaces : supabase/functions/api, supabase/migrations, packages/shared
- [x] TS strict, ESLint (no-restricted-imports entre modules), Prettier, Vitest
- [x] Import de packages/shared depuis la fonction vérifié (sinon supabase/functions/_shared) — vérifié par tsc, Vitest, deno check et deno run
- [x] .env.example, aucun secret commité

⏸

## 2. Socle

- [x] index.ts Hono : routes seulement
- [x] core : bus d'événements synchrone en mémoire, config, erreurs
- [x] tracer : span, log, error, track ; logs JSON ; x-request-id ; middleware sur chaque route ; adaptateur mémoire ; zéro donnée perso
- [x] GET /health + test

⏸

## 3. questions

- [x] Générateur 4 catégories × 3 niveaux, chaque question avec bonne réponse et explication
- [x] Difficulté adaptative (+1 après 3 bonnes d'affilée, −1 après une erreur, bornes 1 à 3)
- [x] Test sur 10 000 générations : 4 réponses différentes, une seule juste

⏸

## 4. identity

- [x] Migration : tables préfixées, RLS activée
- [x] Profil anonyme + rattachement Apple / Google / e-mail sans perte
- [x] Suppression de compte
- [x] Tests

⏸

## 5. game + engagement

- [x] POST /sessions : lot de questions (séance 10, sprint 30, test complet 20)
- [x] POST /sessions/:id/complete : reçoit les réponses, publie session.completed
- [x] engagement écoute : XP (10 × difficulté, +5 si < 8 s, multiplicateur ×1,5 / ×2 / ×3), niveaux, série (1 jour couvert par semaine), objectif du jour (20 bonnes, +50 XP), médailles
- [x] Renvoie le bilan de séance
- [x] Tests par module, tracer en mémoire

⏸

## 6. Écarts avec le cahier des charges

- [x] Aucune question en double dans une séance (F10) : 0 % de doublons (contre jusqu à 74 % avant)
- [x] Mode positionnement : 6 questions (une par catégorie + 2 au hasard), sans chrono, fixe la difficulté de départ (F04, F05)
- [x] Mode entraînement ciblé : 10 questions sur une catégorie choisie (F18)
- [x] XP de curiosité : +2 XP une seule fois par question quand un inscrit lit l'astuce (F14)
- [x] GET état d'engagement pour l'accueil et la progression : XP, niveau, série, jauge du jour, grille des médailles gagnées / à obtenir (F22, F23)
- [x] État de Sax : taille de tête (+5 % par niveau), endormi après 3 jours sans séance (F24)
- [x] Test complet : 1 par semaine en gratuit, illimité en Premium (F17, F33) — module entitlements

⏸

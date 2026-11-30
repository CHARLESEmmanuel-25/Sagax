# Backlog back

## 1. Squelette

- [x] npm workspaces : supabase/functions/api, supabase/migrations, packages/shared
- [x] TS strict, ESLint (no-restricted-imports entre modules), Prettier, Vitest
- [x] Import de packages/shared depuis la fonction vérifié (sinon supabase/functions/_shared) — vérifié par tsc + Vitest ; résolution Deno via deno.json non testée (pas de Deno)
- [x] .env.example, aucun secret commité

⏸

## 2. Socle

- [ ] index.ts Hono : routes seulement
- [ ] core : bus d'événements synchrone en mémoire, config, erreurs
- [ ] tracer : span, log, error, track ; logs JSON ; x-request-id ; middleware sur chaque route ; adaptateur mémoire ; zéro donnée perso
- [ ] GET /health + test

⏸

## 3. questions

- [ ] Générateur 4 catégories × 3 niveaux, chaque question avec bonne réponse et explication
- [ ] Difficulté adaptative (+1 après 3 bonnes d'affilée, −1 après une erreur, bornes 1 à 3)
- [ ] Test sur 10 000 générations : 4 réponses différentes, une seule juste

⏸

## 4. identity

- [ ] Migration : tables préfixées, RLS activée
- [ ] Profil anonyme + rattachement Apple / Google / e-mail sans perte
- [ ] Suppression de compte
- [ ] Tests

⏸

## 5. game + engagement

- [ ] POST /sessions : lot de questions (séance 10, sprint 30, test complet 20)
- [ ] POST /sessions/:id/complete : reçoit les réponses, publie session.completed
- [ ] engagement écoute : XP (10 × difficulté, +5 si < 8 s, multiplicateur ×1,5 / ×2 / ×3), niveaux, série (1 jour couvert par semaine), objectif du jour (20 bonnes, +50 XP), médailles
- [ ] Renvoie le bilan de séance
- [ ] Tests par module, tracer en mémoire

⏸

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

## 7. progress

- [x] Date du test : enregistrer / effacer, date future uniquement (F03)
- [x] progress écoute session.completed : historique par jour (séances, réponses, bonnes réponses, modes joués) et réussite par catégorie, dans ses propres tables
- [x] GET progression (inscrits) : niveau, bonnes réponses au total, série, record de Sprint, médailles, historique sur 30 jours (F26)
- [x] Statistiques par catégorie (Premium) : taux de réussite et tendance sur 7 jours ; aperçu verrouillé sinon (F27)
- [x] Compte à rebours « J-X » + score de préparation sur 100, calculé sur la réussite récente par catégorie ; masqué sans date (F28)
- [x] Plan jusqu'au test (Premium) : 3 tâches par jour, cochées automatiquement quand elles sont faites (F29)
- [x] Tests par module + bout en bout

⏸

## 8. Vraie base, valeurs définitives, RevenueCat

- [x] Base de test : Supabase local si Docker répond, sinon projet cloud « sagax-dev » (clés dans .env, jamais commitées) ; migrations appliquées et adaptateurs Supabase testés
- [x] rules.ts : 10 titres de niveau et 14 médailles définitifs
- [x] Webhook RevenueCat (secret partagé) → entitlements_premium (actif, essai, expiration) ; pas de vérification StoreKit côté back

⏸

## 9. Déploiement de la fonction et CI

- [x] Config de la fonction api : vérification JWT de la passerelle désactivée (le back vérifie lui-même ; le webhook RevenueCat n'a pas de JWT)
- [ ] Déployer api sur sagax-dev et smoke test HTTPS (health, profil anonyme, séance, webhook 401)
- [ ] Test UC02 sur la vraie base : anonyme → rattachement e-mail → même profil, mêmes données (écrit, `npm run test:e2e` à lancer)
- [x] CI GitHub Actions : npm run check à chaque push et pull request (sans secret)

⏸

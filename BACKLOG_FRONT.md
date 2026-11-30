# Backlog front (apps/mobile)

Règles : charte du README (bleu #3366f0, or #ffbf1f, violet #a174ff, jamais de rouge), tutoiement, erreurs « fun ». Écrans selon « Sagax · Écrans du MVP » (16 pages) pour ce qui est dans le périmètre ; Sax en simple emplacement tant que je n'ai pas ses fichiers. Pas de cache, pas d'EAS, pas d'achats, pas de notifications. Dépendance = accord avant. Tests seulement sur la logique. Le front se teste seul : fausse API, tracer en mémoire, aucun back ni réseau ; la logique vit dans des fichiers .ts sans import de react-native (testables par Vitest), les écrans restent minces. `npm run check` vert à chaque étape. Rien poussé sans accord.

## 1. Squelette

- [x] Expo + Expo Router + TypeScript strict dans apps/mobile, dans le workspace npm
- [x] src/modules : api, auth, onboarding, game, engagement, mascot, progress, paywall, reminders, settings, tracer, ui (index.ts chacun)
- [x] Règle ESLint no-restricted-imports entre modules du front, avec test
- [x] Import de @sagax/shared vérifié ; npm run check couvre le front

⏸

## 2. api

- [x] Interface typée avec @sagax/shared, une méthode par route utilisée
- [x] Implémentation HTTP (EXPO_PUBLIC_API_URL) : jeton Bearer, erreurs typées (account_required, quota_exceeded…)
- [x] Fausse API locale en mémoire, même interface
- [x] Choix par EXPO_PUBLIC_API_MODE (http | fake)

⏸

## 3. tracer

- [x] span, log, error, track (même interface que le back)
- [x] x-request-id sur chaque appel api
- [x] Console en développement ; aucune donnée personnelle

⏸

## 4. auth

- [x] Connexion anonyme Supabase au premier lancement
- [x] Jeton fourni au client api

⏸

## 5. Back : ce que les maquettes demandent en plus

- [x] Type de test (entreprise, concours public, sans test) enregistré avec la date (onboarding 1/3, « TON TEST SHL »)
- [x] Niveau de départ renvoyé dans le bilan du positionnement (« niveau de départ 2 »)
- [x] Catégorie prioritaire et son taux pour la séance du jour, accessible à tous (« Priorité : Calcul & numérique (48 %) »)
- [ ] Migration 20261130170000_test_type à appliquer sur sagax-dev (avec le déploiement)

⏸

## 6. Boucle de jeu

- [x] Positionnement (6 questions, sans chrono) → résultat → séance du jour → séance terminée
- [x] Écran question : 4 choix (touches clavier 1 à 4 : pas encore), Valider, progression Q n/10, série en cours (×1,5 / ×2 / ×3) affichée
- [x] Erreur : panneau violet « Oups ! », astuce, « Compris, on continue »
- [x] Comparaison locale de la réponse avec celle du back (test)
- [x] Fin de séance : envoi des réponses, bilan du back
- [x] Résultat : %, détail par catégorie, erreurs avec « Ta réponse »
- [x] Anonyme : explications floutées + « Voir mes explications (gratuit) » ; inscrit : visibles, +2 XP à la lecture (test)
- [ ] Bouton « Voir mes explications » : vraie création de compte (affiche « Bientôt » pour l'instant)
- [ ] Vérifier les écrans dans le simulateur iOS (pas encore vus en vrai)
- [x] Séance terminée : score, +XP, série, objectif, barre de niveau, nouvelle médaille

⏸

## 7. Accueil minimal

- [ ] Série, niveau, objectif du jour (n/20) depuis GET /me/engagement
- [ ] Carte « Séance du jour · 3 min » avec la priorité, bouton « Commencer la séance »
- [ ] J-X et préparation si une date est saisie (GET /me/readiness)

⏸

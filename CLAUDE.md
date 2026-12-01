# Sagax

Les consignes du projet sont dans [README.md](README.md).

## Erreurs

- **Un seul format** : `AppError` et le catalogue `ERROR_CATALOG` dans `packages/shared`. Un code s'écrit `source.module.nom` (ex. `back.game.session_not_found`, `front.api.network`), jamais en texte libre : un nouveau cas = un nouveau code dans le catalogue.
- **Back** : on lève `new CodedError('back.module.nom', message)`. Tout passe par l'unique `app.onError` (`createErrorHandler`, `core/http.ts`) : AppError dans les logs (`source: 'back'`), `{ code, message, requestId }` au front, jamais de pile. Les 4xx sont en niveau info, les 5xx en error.
- **Front** : toute erreur passe par `errors.capture(err, { screen, code })` (module `errors`). Les échecs d'API y arrivent tout seuls avec leur `requestId`. L'ErrorBoundary de `_layout.tsx`, les erreurs globales et les promesses non gérées aussi. Les erreurs partent au back par `POST /api/client-errors` (`source: 'front'`).
- **Jamais** de `console.log` ni de `catch` silencieux ailleurs. Un test garde-fou (`modules/errors/guard.test.ts`) le vérifie.

## Branches et déploiement

- Une branche par chantier (`feat/…`), fusionnée dans **`develop`** (préprod) par pull request.
- **`main`** est la **production** : elle ne reçoit que `develop`, par pull request (le job `main-from-develop` de `check.yml` refuse toute autre branche).
- La CI (`check.yml`) ne fait que vérifier, sans aucun secret. **Pas de déploiement depuis GitHub pour l'instant** : on déploie depuis le Mac, après `supabase login`, avec `npx supabase db push` et `npx supabase functions deploy api`.

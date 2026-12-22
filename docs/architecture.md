# Architecture

Monorepo à workspaces npm. Choix techniques : `docs/stack.md`.

## Modules
| Module | Responsabilité |
|---|---|
| `packages/shared` | Types et règles sans framework, partagés par le back et le front. Compilé par `tsc` vers `dist/` : les autres workspaces l'importent par `@menus/shared` après `npm run build`. Contient pour l'instant une seule règle d'exemple (`isValidGreeting`). |
| `apps/api` | NestJS 12 (ESM). `app.module.ts` assemble logs, TypeORM et modules fonctionnels ; `app.setup.ts` règle l'application (préfixe `/api`, helmet, CORS, filtre d'erreurs, fichiers statiques du front) ; `config.ts` lit l'environnement ; `http/` : erreurs RFC 9457 ; `health/` : `GET /api/health` ; `auth/` : compte du foyer, session, garde globale (voir ci-dessous) ; `greetings/` : trace de socle (`GET /api/greetings`, entité `Greeting`, table `greetings`). |
| `apps/api/migrations` | Migrations Flyway en SQL (`V<n>__<nom>.sql`). Seul propriétaire du schéma. |
| `apps/web` | Vue 3, Vite, Tailwind. `styles/tokens.css` : tokens Ardoise ; `components/AppShell.vue` : coquille et navigation ; `appearance/` : thème et accent ; `views/` : une page par section (`RecipeBook`, `MenuWeek`, `ShoppingList`, `Settings`) et `Home` ; `router/routes.ts` ; `api/client.ts` : client typé. |
| `e2e` | Tests Playwright contre la pile `docker compose`. |

## Flux
- **Donnée** : `Home.vue` → client `openapi-fetch` → `GET /api/greetings` → `GreetingsService` → TypeORM → table `greetings` (créée par `V1__create_greetings.sql`).
- **Contrat d'API** : `npm run api:generate` construit l'API, écrit le document OpenAPI dans `apps/web/src/api/generated/openapi.json` (sans base : Nest démarre en mode `preview`, les fournisseurs ne sont pas instanciés), puis `openapi-typescript` écrit `schema.d.ts`. Les deux fichiers sont versionnés ; toute route ou tout DTO modifié demande de relancer la commande. Les DTO portent `@ApiProperty`.
- **Hors connexion** : `vite-plugin-pwa` génère un service worker qui précache la coquille (JS, CSS, HTML, icônes). Les navigations hors `/api` retombent sur `index.html` ; l'API n'est jamais servie depuis le cache. Les files d'attente IndexedDB arrivent avec la liste de courses.
- **Production** : `docker-compose.prod.yml` (Coolify, build pack Docker Compose) lance `db`, `flyway` (image `Dockerfile.flyway`, migrations embarquées) puis `app`, même image que le local, sous l'utilisateur `node`. Aucun port publié ; santé de `app` par `GET /api/health`. Volumes nommés `db-data` et `photos` (monté sur `/data/photos`, propriété de `node`). `npm run smoke:prod` (`scripts/smoke-prod.sh`) construit, démarre, vérifie et nettoie.
- **Local** : `docker compose` lance `db` (PostgreSQL 18), `flyway` (migrate, terminé avant `app`) et `app` (image du `Dockerfile` : l'API sert `apps/web/dist`).

## Décisions qui engagent la suite
- **Configuration** : tout paramètre et tout secret vient de l'environnement ; `loadConfig` refuse de démarrer en nommant toutes les variables obligatoires absentes. Toute variable obligatoire ajoutée va aussi dans `docker-compose.prod.yml` (avec `:?`), `.env.example` et le README. Le compte du foyer (`AUTH_USERNAME`, `AUTH_PASSWORD`) est relu par `loadAuthConfig`, hors de `loadConfig`.
- **Photos** : les fichiers s'écrivent sous `/data/photos`, seul chemin inscriptible de l'image, porté par le volume `photos`.
- **Session** : `AuthGuard` est global (`APP_GUARD`) : toute route d'API répond 401 sans cookie `session` valide, sauf celles marquées `@Public()` (santé, connexion, déconnexion). Une nouvelle route est donc protégée par défaut. Le garde pose `request.session` (`{ userId, householdId }`), lisible par `@CurrentSession()`.
- **Foyer** : toute donnée métier est rattachée au `household_id` de la session, jamais à un identifiant fourni par le client. Tables `households` et `users` (V2) ; le compte est créé au démarrage depuis `AUTH_USERNAME` et `AUTH_PASSWORD` s'il n'existe pas (`AuthBootstrapService`), sans jamais modifier un compte existant.
- **Jeton** : JWT (30 jours) dans un cookie `httpOnly`, `Secure`, `SameSite=Lax`, signé avec le hachage Argon2 de l'utilisateur : aucun secret de plus à configurer, et un changement de mot de passe invalide les sessions. Sans état serveur : plusieurs appareils, pas de révocation individuelle.
- **Tentatives** : `LoginAttempts`, en mémoire, par identifiant saisi : 5 échecs sur 15 minutes glissantes, puis 429 avec `Retry-After`. Un redémarrage la remet à zéro.
- **Front** : le routeur (`router/guard.ts`) interroge `GET /api/auth/session` une fois, les routes `meta.public` (connexion) y échappent ; un 401 en cours d'usage renvoie à `/connexion`. Serveur injoignable : la coquille s'ouvre, les appels de données signalent l'échec.
- **Tokens** : couleurs, rayons, écarts et cibles tactiles sont des variables CSS de `tokens.css`, exposées à Tailwind par `@theme inline` (`bg-surface`, `p-pad`, `gap-gap`, `rounded-base`, `min-h-target`…). Rien en dur ailleurs ; `tokens.test.ts` le vérifie dans `apps/web/src`. Exceptions inévitables : les couleurs du manifeste et des `<meta name="theme-color">`, qui ne lisent pas les variables CSS. Chaque couleur est `light-dark(clair, sombre)`, résolue par `color-scheme` : il suit le système tant que `<html>` n’a pas de `data-theme`, et `data-theme="dark|light"` le force. `data-accent` sur `<html>` (six valeurs, défaut `green`) ne remplace que `brand` et `brand-text`. Tout nouveau token de couleur s’écrit en `light-dark()`.
- **Apparence** : le choix (thème, accent) vit dans `localStorage` (`menus.appearance`), par appareil, jamais envoyé au serveur. `appearance/appearance.ts` le lit, l’applique à `<html>` et le conserve ; `Settings.vue` le règle. `public/appearance-init.js`, script classique dans le `<head>`, applique le choix avant le premier rendu (la CSP de helmet interdit les scripts en ligne) : il duplique la clé et les valeurs d’`appearance.ts`, et `init-script.test.ts` les garde alignées. Les `<meta name="theme-color">` suivent le système, pas le thème forcé.
- **Erreurs** : toute erreur de l'API sort en `application/problem+json` (RFC 9457) ; une erreur inattendue ne révèle pas sa cause.
- **CORS** : aucune origine autorisée par défaut (le front est servi par l'API) ; `CORS_ORIGINS` ajoute des origines.
- **Schéma** : TypeORM avec `synchronize: false` ; toute table passe par une migration Flyway, jamais modifiée après application.
- **Tests** : `npm test` lance Vitest sur les trois workspaces (`projects` dans `vitest.config.ts`, reporter `agent`). Les tests de l'API instancient les classes à la main : Vitest ne produit pas les métadonnées de décorateurs, donc pas d'injection de dépendances en test unitaire.

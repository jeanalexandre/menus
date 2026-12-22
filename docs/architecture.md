# Architecture

Monorepo à workspaces npm. Choix techniques : `docs/stack.md`.

## Modules
| Module | Responsabilité |
|---|---|
| `packages/shared` | Types et règles sans framework, partagés par le back et le front. Compilé par `tsc` vers `dist/` : les autres workspaces l'importent par `@menus/shared` après `npm run build`. Contient pour l'instant une seule règle d'exemple (`isValidGreeting`). |
| `apps/api` | NestJS 12 (ESM). `app.module.ts` assemble logs, TypeORM et modules fonctionnels ; `app.setup.ts` règle l'application (préfixe `/api`, helmet, CORS, filtre d'erreurs, fichiers statiques du front) ; `config.ts` lit l'environnement ; `http/` : erreurs RFC 9457 ; `health/` : `GET /api/health` ; `greetings/` : trace de socle (`GET /api/greetings`, entité `Greeting`, table `greetings`). |
| `apps/api/migrations` | Migrations Flyway en SQL (`V<n>__<nom>.sql`). Seul propriétaire du schéma. |
| `apps/web` | Vue 3, Vite, Tailwind. `styles/tokens.css` : tokens Ardoise ; `components/AppShell.vue` : coquille et navigation ; `views/` : une page par section (`RecipeBook`, `MenuWeek`, `ShoppingList`, `Settings`) et `Home` ; `router/routes.ts` ; `api/client.ts` : client typé. |
| `e2e` | Tests Playwright contre la pile `docker compose`. |

## Flux
- **Donnée** : `Home.vue` → client `openapi-fetch` → `GET /api/greetings` → `GreetingsService` → TypeORM → table `greetings` (créée par `V1__create_greetings.sql`).
- **Contrat d'API** : `npm run api:generate` construit l'API, écrit le document OpenAPI dans `apps/web/src/api/generated/openapi.json` (sans base : Nest démarre en mode `preview`, les fournisseurs ne sont pas instanciés), puis `openapi-typescript` écrit `schema.d.ts`. Les deux fichiers sont versionnés ; toute route ou tout DTO modifié demande de relancer la commande. Les DTO portent `@ApiProperty`.
- **Hors connexion** : `vite-plugin-pwa` génère un service worker qui précache la coquille (JS, CSS, HTML, icônes). Les navigations hors `/api` retombent sur `index.html` ; l'API n'est jamais servie depuis le cache. Les files d'attente IndexedDB arrivent avec la liste de courses.
- **Production** : `docker-compose.prod.yml` (Coolify, build pack Docker Compose) lance `db`, `flyway` (image `Dockerfile.flyway`, migrations embarquées) puis `app`, même image que le local, sous l'utilisateur `node`. Aucun port publié ; santé de `app` par `GET /api/health`. Volumes nommés `db-data` et `photos` (monté sur `/data/photos`, propriété de `node`). `npm run smoke:prod` (`scripts/smoke-prod.sh`) construit, démarre, vérifie et nettoie.
- **Local** : `docker compose` lance `db` (PostgreSQL 18), `flyway` (migrate, terminé avant `app`) et `app` (image du `Dockerfile` : l'API sert `apps/web/dist`).

## Décisions qui engagent la suite
- **Configuration** : tout paramètre et tout secret vient de l'environnement ; `loadConfig` refuse de démarrer en nommant toutes les variables obligatoires absentes. Toute variable obligatoire ajoutée va aussi dans `docker-compose.prod.yml` (avec `:?`), `.env.example` et le README.
- **Photos** : les fichiers s'écrivent sous `/data/photos`, seul chemin inscriptible de l'image, porté par le volume `photos`.
- **Tokens** : couleurs, rayons, écarts et cibles tactiles sont des variables CSS de `tokens.css`, exposées à Tailwind par `@theme inline` (`bg-surface`, `p-pad`, `gap-gap`, `rounded-base`, `min-h-target`…). Rien en dur ailleurs ; `tokens.test.ts` le vérifie dans `apps/web/src`. Exceptions inévitables : les couleurs du manifeste et des `<meta name="theme-color">`, qui ne lisent pas les variables CSS. Thème sombre/clair par `prefers-color-scheme` ; accent vert seulement, les cinq autres viennent avec la fonctionnalité de choix.
- **Erreurs** : toute erreur de l'API sort en `application/problem+json` (RFC 9457) ; une erreur inattendue ne révèle pas sa cause.
- **CORS** : aucune origine autorisée par défaut (le front est servi par l'API) ; `CORS_ORIGINS` ajoute des origines.
- **Schéma** : TypeORM avec `synchronize: false` ; toute table passe par une migration Flyway, jamais modifiée après application.
- **Tests** : `npm test` lance Vitest sur les trois workspaces (`projects` dans `vitest.config.ts`, reporter `agent`). Les tests de l'API instancient les classes à la main : Vitest ne produit pas les métadonnées de décorateurs, donc pas d'injection de dépendances en test unitaire.

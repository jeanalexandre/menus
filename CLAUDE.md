# menus

Livre de recettes, menu de la semaine proposé par règles, liste de courses hors connexion. Application web PWA auto-hébergée.

## Où trouver quoi
- Cadrage : `docs/brief.md` (besoins, non-objectifs), `docs/ux.md` (parcours, écrans, tokens), `docs/maquettes/` (écrans de référence), `docs/stack.md` (choix techniques, règle d'ajout de dépendance).
- Documentation tenue par les agents : `README.md` (installer, lancer), `docs/architecture.md` (modules, modèle de données, flux hors connexion).

## Commandes de qualité
Le dépôt est vide : ces commandes décrivent la cible. L'issue de socle crée les scripts ; retirer cette phrase une fois le socle livré.

| Besoin | Commande |
|---|---|
| Installation | `npm ci` |
| Stack locale | `docker compose up -d` |
| Tests unitaires | `npm test` |
| Tests ciblés | `npm test -- <chemin ou motif>` |
| Tests e2e | `npm run e2e` |
| Lint | `npm run lint` |
| Formatage | `npm run format` (vérification : `npm run format:check`) |
| Types | `npm run typecheck` |
| Build | `npm run build` |
| Client d'API | `npm run api:generate` |
| Audit | `npm audit --audit-level=high` |

Les commandes de tests n'affichent que les échecs et un résumé.

## Conventions
- Documentation en français, code en anglais (identifiants, commentaires, messages de commit).
- Commits en Conventional Commits. Branche `main`.
- Monorepo à workspaces npm : `apps/api` (NestJS), `apps/web` (Vue), `packages/shared` (types et règles du menu, sans framework).
- Noms : composants Vue en `PascalCase` et nommés comme dans `docs/ux.md` (`MenuWeek`, `ReplaceMeal`, `ShoppingList`, `RecipeBook`, `RecipeDetail`, `RecipeForm`, `Settings`) ; entités en `PascalCase` singulier (`Recipe`, `Ingredient`, `User`, `Household`) ; tables et colonnes en `snake_case` ; routes d'API en `kebab-case` au pluriel.
- Couleurs, rayons et écarts : uniquement par les tokens de `docs/ux.md`, jamais de valeur en dur.
- Schéma : migrations Flyway en SQL dans `apps/api/migrations/`, jamais modifiées une fois appliquées. TypeORM avec `synchronize: false`.
- Fichiers générés (`apps/web/src/api/generated/`) : exclus du lint et du formatage, jamais édités à la main.
- Aucun secret dans le dépôt : variables d'environnement, `.env.example` sans valeur réelle.
- La version de `@playwright/test` du projet suit celle de `.factory/Dockerfile`.

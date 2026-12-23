# Stack : menus

Type : application web PWA (installable, liste de courses hors connexion), monorepo.

## Choix
| Domaine | Choix | Pourquoi |
|---|---|---|
| Runtime | Node.js 26 | LTS active, acceptée par toutes les dépendances retenues. |
| Langage | TypeScript 6 | Types partagés entre back, front et stockage hors connexion. Pas la 7 : `typescript-eslint` 8 exige une version inférieure à 6.1. |
| Front | Vue 3, Vite 8, Vue Router 5, Pinia 4 | Ni SSR ni SEO, donc pas de Nuxt. |
| Styles | Tailwind CSS 4 | Les tokens de `ux.md` sont des variables CSS : thème et accent changent sans rebuild. |
| PWA | `vite-plugin-pwa` 2 (Workbox) | Installation sur téléphone, cache de l'application. |
| Hors connexion | IndexedDB et file d'attente des coches | Seule la liste de courses fonctionne sans réseau. Les coches partent au retour du réseau ; la dernière coche gagne. Menu et livre demandent le réseau. |
| Back | NestJS 12, TypeORM 1 (`synchronize: false`) | Un seul langage : les règles du menu vivent dans `packages/shared` et servent au back (proposition) comme au front (règle enfreinte affichée sans appel réseau). |
| Données | PostgreSQL 18 | La 19 n'a que sa version 19.0. |
| Migrations | Flyway 13, SQL dans le dépôt | Jamais modifiées une fois appliquées ; aucune synchronisation par l'ORM. Compatibilité Flyway 13 et PostgreSQL 18 à contrôler dans l'issue de socle. |
| Contrat d'API | OpenAPI par `@nestjs/swagger`, client TypeScript généré | Le front ne décrit jamais l'API à la main. |
| Authentification | JWT dans un cookie `httpOnly`, mot de passe haché en Argon2 | Un compte partagé en première version ; `User`, `Household` et la visibilité des recettes existent déjà en base. |
| Photos | Volume Docker, redimensionnement par `sharp` | Vignette et grande taille créées à l'envoi. Le volume est à sauvegarder avec la base. |
| Gestes | Événements pointeur, avec `@vueuse/core` | Échange de 14 créneaux fixes et glissé des cartes : aucune bibliothèque de glisser-déposer maintenue ne convient. À prototyper tôt sur téléphone. |
| Tests | Vitest 5, Playwright 1 | Unitaires front et back ; e2e contre le `docker compose` local, mode hors connexion compris. |
| Qualité | ESLint 10, Prettier 3 | Une commande par outil. |
| Local | `docker compose`, ports paramétrés | Reproduit la stack : application, PostgreSQL, Flyway. |
| Sécurité | Validation des entrées côté back, CORS restrictif, en-têtes de sécurité, limite de tentatives de connexion | L'instance est exposée sur Internet. |
| Observabilité | Logs JSON sur la sortie standard, erreurs d'API en RFC 9457, endpoint de santé | |

## Bibliothèques
| Bibliothèque | Rôle |
|---|---|
| `@nestjs/typeorm`, `pg` | Accès PostgreSQL |
| `@nestjs/swagger` | Document OpenAPI |
| `class-validator`, `class-transformer` | Validation des entrées |
| `@nestjs/jwt`, `cookie-parser`, `argon2` | Session par cookie, hachage du mot de passe |
| `helmet` | En-têtes de sécurité (la limite de tentatives de connexion est maison : `@nestjs/throttler` compte les requêtes, pas les échecs) |
| `nestjs-pino` | Logs JSON |
| `sharp` | Redimensionnement des photos |
| `@types/multer` | Types de l'envoi de fichiers (`multer` vient avec `@nestjs/platform-express`) |
| `openapi-typescript`, `openapi-fetch` | Client TypeScript généré depuis OpenAPI |
| `vite-plugin-pwa`, `workbox-window` | Service worker, mise à jour de l'application |
| `idb` | Accès à IndexedDB |
| `@vueuse/core` | Gestes au pointeur, état du réseau, thème |
| `lucide-vue-next` | Pictogrammes d'interface |
| `vue-tsc`, `@vue/test-utils`, `typescript-eslint`, `eslint-plugin-vue` | Vérification de types, tests de composants, lint |

## Structure du dépôt
```
apps/api/          NestJS : modules, entités, migrations Flyway dans apps/api/migrations/
apps/web/          Vue : pages, composants, stores, service worker
packages/shared/   Types et règles du menu, sans dépendance à un framework
docs/              Cadrage et documentation
.factory/          Image des agents
```
Workspaces npm. Le client d'API généré vit dans `apps/web/src/api/generated/` : exclu du lint et du formatage, jamais édité à la main.

## Livraison
- Un seul conteneur applicatif : l'API sert le front buildé. Dockerfile multi-stage, utilisateur non root.
- Coolify, build pack Docker Compose : application, PostgreSQL, Flyway. Aucun port publié, secrets générés par Coolify.
- Deux volumes : données PostgreSQL, photos.
- Un merge sur `main` déploie.
- Aucun secret dans le dépôt : variables d'environnement, `.env.example` sans valeur réelle.

## Ajouter une dépendance
- Le dev ajoute seul une bibliothèque de petite surface qui sert l'issue, et le dit dans ses décisions.
- Un framework, un service externe ou un changement de version majeure passe par l'humain.

## Versions épinglées
- `@playwright/test` 1.66, comme `.factory/Dockerfile`.
- `typescript` 6, `vite-plugin-pwa` 2, `eslint-config-prettier` (désactive les règles de style d'ESLint que Prettier tient).
- `fake-indexeddb` (dépendance de développement du front) : IndexedDB dans les tests Vitest de la liste de courses.
- `express` et `pino`, `pino-http` : dépendances directes de l'API (fichiers statiques ; sorties de `nestjs-pino`).

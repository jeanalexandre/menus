# menus

Livre de recettes, menu de la semaine proposé par règles, liste de courses hors connexion. Application web PWA auto-hébergée.

## Prérequis

- Node.js 26 et npm
- Docker avec le plugin Compose

Flyway n'est pas à installer : il tourne dans la pile Docker Compose.

## Installer et lancer en local

```sh
npm ci
cp .env.example .env     # puis renseigner DB_PASSWORD, AUTH_USERNAME et AUTH_PASSWORD
docker compose up -d --build
```

L'application s'ouvre sur `http://localhost:8080` (port réglé par `APP_PORT`). Connectez-vous avec le compte de `AUTH_USERNAME` / `AUTH_PASSWORD` : il est créé au premier démarrage, et un redémarrage ne change jamais son mot de passe. La page d'accueil affiche une valeur lue dans PostgreSQL par l'API.

La pile locale comprend l'application (l'API sert le front construit), PostgreSQL 18 et Flyway, qui applique les migrations de `apps/api/migrations/` avant le démarrage de l'application. Les photos envoyées vivent dans le volume `photos` (`/data/photos`, réglable par `PHOTOS_DIR`).

Pour arrêter la pile : `docker compose down`. Cette commande garde les volumes (base `db-data` et photos `photos`), donc vos données restent.

Pour suivre les journaux des services : `docker compose logs -f`. On quitte cette commande par Ctrl-C, sans arrêter les services.

Pour suivre les journaux d'un seul service : `docker compose logs -f <service>`. `Ctrl-C` arrête le suivi sans arrêter le service.

Pour relancer un seul service, par exemple après un changement de configuration : `docker compose restart <service>`. Cette commande ne touche ni aux autres services ni aux volumes.

Pour développer le front avec rechargement à chaud : `npm run dev -w @menus/web` (le serveur de Vite relaie `/api` vers l'API).

## Vérifier la production en local

Docker doit être démarré avant de lancer `npm run smoke:prod`.

```sh
npm run smoke:prod
```

La commande construit l'image de production, démarre `docker-compose.prod.yml` avec un mot de passe jetable, vérifie `/api/health` et la page d'accueil depuis le conteneur de l'application (aucun port n'est publié), puis supprime conteneurs et volumes. Elle échoue si une étape échoue.

## Déployer avec Coolify

Le déploiement se branche à la main ; le dépôt fournit `docker-compose.prod.yml`.

1. Nouvelle ressource, dépôt GitHub, branche `main`, build pack **Docker Compose**, fichier `docker-compose.prod.yml`.
2. Variables à renseigner :
   - `DB_PASSWORD` (obligatoire, généré par Coolify) : sans lui, le compose refuse de démarrer ;
   - `DB_NAME`, `DB_USER` (défaut `menus`) ;
   - `CORS_ORIGINS` (facultatif, vide : même origine seulement).
   - `AUTH_USERNAME`, `AUTH_PASSWORD` (obligatoires) : identifiant et mot de passe du compte du foyer, créé au premier démarrage ;
3. Domaine : associer le service `app`, port interne `3000`. Aucun port n'est publié par le compose.
4. Volumes à sauvegarder : `db-data` (données PostgreSQL) et `photos` (photos des recettes, montés sur `/data/photos`).
5. Déploiement à chaque merge sur `main` : activer le déploiement automatique (webhook GitHub) de la ressource.

Au démarrage, Flyway applique les migrations, puis seulement l'application démarre. Si une variable obligatoire manque, l'application s'arrête en nommant la variable.

## Pour les développeurs et les agents

Commandes de qualité et conventions : `CLAUDE.md`. Structure et décisions : `docs/architecture.md`. Choix techniques : `docs/stack.md`.

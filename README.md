# menus

Livre de recettes, menu de la semaine proposé par règles, liste de courses hors connexion. Application web PWA auto-hébergée.

## Prérequis

- Node.js 26 et npm
- Docker avec le plugin Compose

## Installer et lancer en local

```sh
npm ci
cp .env.example .env     # puis renseigner DB_PASSWORD
docker compose up -d --build
```

L'application s'ouvre sur `http://localhost:8080` (port réglé par `APP_PORT`). La page d'accueil affiche une valeur lue dans PostgreSQL par l'API.

La pile locale comprend l'application (l'API sert le front construit), PostgreSQL 18 et Flyway, qui applique les migrations de `apps/api/migrations/` avant le démarrage de l'application.

Pour développer le front avec rechargement à chaud : `npm run dev -w @menus/web` (le serveur de Vite relaie `/api` vers l'API).

## Livrer

La livraison sur le serveur n'est pas encore en place. Une fois le socle livré, un merge sur `main` doit déployer (voir `docs/stack.md`).

## Pour les développeurs et les agents

Commandes de qualité et conventions : `CLAUDE.md`. Structure et décisions : `docs/architecture.md`.

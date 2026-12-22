#!/bin/sh
# Builds the production image, starts the production compose file locally, checks the health
# endpoint and the home page from inside the application container (no port is published),
# then tears the stack down. Exit code is non-zero on any failure.
set -eu

cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME=menus-smoke
# Throwaway password for this run only; nothing is written to disk.
DB_PASSWORD="$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')"
export DB_PASSWORD
AUTH_USERNAME=smoke
AUTH_PASSWORD="$DB_PASSWORD"
export AUTH_USERNAME AUTH_PASSWORD
compose="docker compose -f docker-compose.prod.yml"

cleanup() { $compose down --volumes --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT

$compose up --build --wait --wait-timeout 300

check='fetch(process.argv[1]).then(async r=>{const t=await r.text();if(!r.ok||!t.includes(process.argv[2]))process.exit(1)},()=>process.exit(1))'
$compose exec -T app node -e "$check" http://localhost:3000/api/health 'ok'
echo "health: ok"
$compose exec -T app node -e "$check" http://localhost:3000/ '<div id="app"'
echo "home page: ok"

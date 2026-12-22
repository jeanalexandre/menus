# Image des agents pour le projet menus.
# Rien du projet n'est copié ici : l'agent clone le dépôt au démarrage.

FROM node:26-bookworm-slim AS node

FROM jaja-factory/base:dev

USER root

# Node.js 26 et npm, repris de l'image officielle (même base Debian 12).
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules /usr/local/lib/node_modules
# libatomic1 : requis par le binaire node, absent de l'image de base.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libatomic1 \
 && rm -rf /var/lib/apt/lists/*
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

# Paquets système de Chromium pour les e2e. Garder la même version mineure
# de Playwright que @playwright/test dans le projet.
ARG PLAYWRIGHT_VERSION=1.66
RUN npx --yes playwright@${PLAYWRIGHT_VERSION} install-deps chromium \
 && rm -rf /var/lib/apt/lists/* /root/.npm

USER agent

RUN npx --yes playwright@${PLAYWRIGHT_VERSION} install chromium \
 && rm -rf /home/agent/.npm

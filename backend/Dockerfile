FROM node:22-slim AS builder

WORKDIR /app

# System deps required by Prisma
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Install backend dependencies
COPY backend/package*.json ./
RUN npm ci

# Schéma racine = source de vérité — on injecte url/directUrl comme prisma:schema.
# (backend/prisma/schema.prisma est une copie générée qui peut dériver.)
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN sed -i 's/^datasource db {/datasource db {\n  url      = env("DATABASE_URL")\n  directUrl = env("DIRECT_URL")/' ./prisma/schema.prisma
RUN DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder DIRECT_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder npx prisma generate --schema=./prisma/schema.prisma

# Copy source and build
COPY backend ./
RUN npm run build

# Prune dev dependencies
RUN npm prune --omit=dev

FROM node:22-slim AS runner

WORKDIR /app

# Chromium is needed to generate PDF certificates from HTML
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    curl \
    chromium-sandbox \
    curl \
    ca-certificates \
    libnss3 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    libdrm2 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    libgbm1 \
    libasound2 \
    libpango-1.0-0 \
    libcairo2 \
    && rm -rf /var/lib/apt/lists/*

# Docker CLI statique : la moulinette pilote des conteneurs sandbox via le
# socket Docker de l'hôte (monté par le compose VPS). Sans ce binaire,
# MOULINETTE_USE_DOCKER=true ne peut pas fonctionner.
# Vérification d'intégrité : passer --build-arg DOCKER_CLI_SHA256=<sha256 de docker-27.5.1.tgz> (voir docs Docker).
ARG DOCKER_CLI_SHA256=""
RUN curl -fsSL -o /tmp/docker.tgz https://download.docker.com/linux/static/stable/x86_64/docker-27.5.1.tgz \
    && if [ -n "$DOCKER_CLI_SHA256" ]; then echo "$DOCKER_CLI_SHA256  /tmp/docker.tgz" | sha256sum -c -; else echo "WARN: DOCKER_CLI_SHA256 non fourni, binaire non vérifié"; fi \
    && tar xzf /tmp/docker.tgz -C /tmp \
    && mv /tmp/docker/docker /usr/local/bin/docker \
    && rm -rf /tmp/docker /tmp/docker.tgz

ENV NODE_ENV=production
ENV PORT=3000
ENV CHROME_PATH=/usr/bin/chromium

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
# Migrations nécessaires au preDeployCommand (prisma migrate deploy).
COPY prisma/migrations ./prisma/migrations

# Exécution non-root : le daemon Docker est joint via DOCKER_HOST (proxy TCP filtrant), plus de socket monté.
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node

EXPOSE 3000

# Démarre l'API directement.
# Le schéma est géré via `prisma db push` (pas de dossier migrations copié ici) —
# `migrate deploy` échouait au démarrage : advisory lock timeout sur le cold-start
# Neon (>10s). La DB a déjà le schéma.
CMD ["node", "dist/index.js"]

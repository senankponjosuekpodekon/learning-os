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
    chromium-sandbox \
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

ENV NODE_ENV=production
ENV PORT=3000
ENV CHROME_PATH=/usr/bin/chromium

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000

# Apply migrations on container start, then start the API
# DIRECT_URL tombe sur DATABASE_URL si non défini (Postgres direct)
CMD ["sh", "-c", "DATABASE_URL=$DATABASE_URL DIRECT_URL=${DIRECT_URL:-$DATABASE_URL} npx prisma migrate deploy --schema=./prisma/schema.prisma && node dist/index.js"]

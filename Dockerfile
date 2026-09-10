FROM node:22-slim AS builder

WORKDIR /app

# System deps required by native packages (Prisma, sharp, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

COPY . .

# Build-time env variables (Render injects service env vars as build args)
ARG DATABASE_URL
ARG DIRECT_URL
ARG GOOGLE_CLIENT_ID
ARG GOOGLE_CLIENT_SECRET
ARG NEXT_PUBLIC_APP_URL
ARG AUTH_SECRET
ARG NEXTAUTH_SECRET
ENV NODE_ENV=production
RUN npm run build

# Remove dev dependencies before copying node_modules to the runner image
RUN npm prune --omit=dev

FROM node:22-slim AS runner

WORKDIR /app

# Chrome is needed to generate PDF certificates from HTML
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
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./
COPY --from=builder /app/next.config.* ./

EXPOSE 3000

# Run migrations on container start, then start the app
# (Render free tier does not support preDeployCommand)
CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]

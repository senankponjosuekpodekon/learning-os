FROM node:22-alpine AS builder

WORKDIR /app

# Install frontend dependencies
COPY frontend/package*.json ./
RUN npm ci

# Copy source and build (NEXT_PUBLIC_API_URL must be provided as build arg)
COPY frontend ./
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
# Feature-flag runtime in-browser : passer --build-arg NEXT_PUBLIC_WEBCONTAINER_ENABLED=false
# coupe WebContainers au build (licence requise pour usage commercial). Défaut : activé.
ARG NEXT_PUBLIC_WEBCONTAINER_ENABLED
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_WEBCONTAINER_ENABLED=$NEXT_PUBLIC_WEBCONTAINER_ENABLED
RUN npm run build

FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next

EXPOSE 3000

CMD ["sh", "-c", "npx next start -p ${PORT:-3000}"]

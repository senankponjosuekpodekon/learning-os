# Déploiement gratuit de Learning OS

Ce guide explique comment déployer l'application sur des plateformes **gratuites** : Render, Railway, Vercel (limites notées).

---

## Variables d'environnement

Copie `env.example` vers `.env.local` et remplis les valeurs en production.

```bash
cp env.example .env.local
```

Variables **obligatoires** :

- `DATABASE_URL` : PostgreSQL (Render / Railway / Supabase / Neon).
- `NEXTAUTH_URL` : URL publique de l'app (`https://xxx.onrender.com`).
- `NEXTAUTH_SECRET` : secret fort (`openssl rand -base64 32`).
- `NEXT_PUBLIC_APP_URL` : identique à `NEXTAUTH_URL`.

Variables **optionnelles** :

- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` : connexion Google.
- `UPLOADTHING_TOKEN` : uploads de fichiers.
- `RESEND_API_KEY` : envoi d'emails.
- `STRIPE_*` : paiements.
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` : rate limiting.
- `OLLAMA_URL` / `OLLAMA_MODEL` ou `OPENAI_API_KEY` : IA générative.
- `SENTRY_DSN` : observabilité.

---

## 1. Render (recommandé pour le free tier)

1. **Base de données** : tu peux utiliser le PostgreSQL gratuit de Render ou un service externe comme **Neon**.
   - Si tu utilises **Neon**, copie l'URL **pooled** (`*-pooler.*`) pour l'app et l'URL **non-pooled** (`*.neon.tech` sans `-pooler`) pour les migrations (`DIRECT_URL` dans `prisma/schema.prisma` si tu l'ajoutes).
2. Crée un **Web Service** avec `Docker` comme environnement.
3. Connecte le repo GitHub (branche `dev`).
4. Render utilise automatiquement le `Dockerfile` à la racine.
5. Renseigne les variables d'environnement dans l'interface Render :
   - `DATABASE_URL` (et `DIRECT_URL` si configuré)
   - `NEXTAUTH_URL` = `https://<service>.onrender.com`
   - `NEXTAUTH_SECRET`
   - `NEXT_PUBLIC_APP_URL` = identique à `NEXTAUTH_URL`
   - `CHROME_PATH=/usr/bin/chromium`
6. Déclenche le déploiement.
7. Applique les migrations sur la base distante si nécessaire :

   ```bash
   DATABASE_URL="postgresql://..." npx prisma migrate deploy
   ```

> Le Dockerfile installe Chromium pour la génération de certificats PDF.

---

## 2. Railway

1. Crée un projet Railway et ajoute une base PostgreSQL.
2. Ajoute le service `GitHub` → sélectionne le repo.
3. Railway détecte le `Dockerfile`.
4. Remplis les variables d'environnement.
5. Déploie.

---

## 3. Vercel (limité)

Vercel est pris en charge pour le front, mais **la génération PDF avec Chromium ne fonctionne pas nativement** (Puppeteer nécessite un binaire lourd et dépasse les limites des fonctions serverless).

### Prérequis

- Une base PostgreSQL externe. **Neon** (free tier) est recommandé : copie l'URL **pooled** (`*-pooler.*`) pour l'app et l'URL **non-pooled** pour `prisma migrate deploy`.
- Un projet Vercel relié au repo GitHub.

### Étapes

1. Sur Vercel, clique **Add New Project** → importe `learning-os`.
2. Dans **Settings → Git**, choisis la branche `dev` (ou `main`).
3. Le `vercel.json` à la racine configure déjà :
   - `framework: nextjs`
   - `buildCommand: prisma migrate deploy && next build`
   - `installCommand: npm install`
4. Dans **Storage**, crée/relie une base **Vercel Postgres** ou renseigne `DATABASE_URL` d'un **Neon** existant.
   - Avec **Neon**, utilise l'URL **pooled** (`*-pooler.*`) pour `DATABASE_URL`.
   - Renseigne aussi `DIRECT_URL` avec l'URL **non-pooled** de Neon pour que `prisma migrate deploy` fonctionne.
5. Remplis les variables d'environnement (voir la liste complète plus haut) :
   - `DATABASE_URL` (Neon pooled / Vercel Postgres)
   - `DIRECT_URL` (Neon non-pooled, pour les migrations)
   - `NEXTAUTH_SECRET` (`openssl rand -base64 32`)
   - `NEXTAUTH_URL` = `https://<ton-projet>.vercel.app`
   - `NEXT_PUBLIC_APP_URL` = identique à `NEXTAUTH_URL`
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
   - `UPLOADTHING_TOKEN`
   - `RESEND_API_KEY`, `STRIPE_*`, `UPSTASH_*`, `SENTRY_DSN` selon les besoins
6. Déploie. Le build lance automatiquement `prisma migrate deploy` puis `next build`.

### Limitations et certificats PDF

Les fonctions Vercel n'incluent pas Chromium. Deux options :

- **Option A (recommandée)** : Désactiver `/api/certificate/generate` ou remplacer la génération Puppeteer par un service externe (`@sparticuz/chromium` packagé, Browserless, API PDF, etc.).
- **Option B** : Si tu veux garder les PDF, utilise `@sparticuz/chromium-min` avec `puppeteer-core` et adapte `src/lib/certificate.ts` pour charger le binaire Vercel-compatible. Cela augmente la taille du bundle serverless.

---

## Déploiement local avec Docker

```bash
# Clone et entre dans le projet
cd learning-os

# Lance l'app + PostgreSQL
docker compose up --build -d

# Applique les migrations
docker compose exec app npx prisma migrate deploy

# Seed optionnel
docker compose exec app npx prisma db seed
```

L'application est disponible sur `http://localhost:3000`.

---

## Commandes utiles

```bash
# Build local
npm run build

# Vérifications avant push
npm run lint
npm run type-check
npm run test
npm run e2e
```

---

## Points d'attention

- `next.config.ts` active `cacheComponents` (requis par `"use cache"` dans `src/lib/data.ts`).
- Les appels à `auth()` dans les route handlers API passent par `safeAuth()` qui gère l'erreur `HANGING_PROMISE_REJECTION` pendant le build.
- N'oublie pas `NEXTAUTH_SECRET` en production.
- Sur Vercel, la génération de certificats PDF nécessite une alternative à Puppeteer/Chromium (voir section Vercel).

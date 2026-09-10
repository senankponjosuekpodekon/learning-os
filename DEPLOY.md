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

## Continuous Deployment

Un workflow GitHub Actions `deploy.yml` est fourni dans `.github/workflows/`. Il déclenche un déploiement Render **après que le workflow CI passe avec succès**.

### Mise en place

1. Crée le service Render via le blueprint `render.yaml`.
2. Va dans **Settings → Deploy Hook** du service Render.
3. Copie l’URL du **Deploy Hook**.
4. Dans le repo GitHub : **Settings → Secrets and variables → Actions → New repository secret**.
5. Nomme-le `RENDER_DEPLOY_HOOK` et colle l’URL.
6. Assure-toi que `autoDeploy: false` est dans `render.yaml` pour éviter les doubles déploiements.

Dès que tu pousses sur `dev` ou `main` :
- `CI` s’exécute (lint, type-check, build, tests, e2e).
- `CD` déclenche le deploy hook Render si et seulement si le CI réussit.

---

## 1. Render (recommandé pour le free tier)

Un blueprint `render.yaml` est fourni à la racine du repo. Il crée un Web Service Docker avec :
- injection automatique des variables d'environnement en tant que *build args*
- installation de Chromium dans le conteneur (génération de PDF)
- `CMD` du `Dockerfile` qui applique `npx prisma migrate deploy` au démarrage du conteneur (le *pre-deploy command* n'étant pas disponible sur le free tier)

### Avec le blueprint (recommandé)

1. Va sur [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint**.
2. Sélectionne le repo `learning-os` et la branche `dev`.
3. Remplis les variables demandées :
   - `DATABASE_URL` : URL **pooled** de Neon (ou connexion Render Postgres)
   - `DIRECT_URL` : URL **non-pooled** de Neon (uniquement pour les migrations)
   - `NEXTAUTH_URL` : `https://<nom-service>.onrender.com`
   - `NEXT_PUBLIC_APP_URL` : identique à `NEXTAUTH_URL`
   - `NEXTAUTH_SECRET` : généré automatiquement
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` : optionnel
   - `UPLOADTHING_TOKEN`, `STRIPE_*`, `RESEND_API_KEY`, `UPSTASH_*`, `SENTRY_DSN` : optionnels
4. Clique **Apply**.

Render va builder l'image Docker puis démarrer le service. Les migrations s'appliquent automatiquement au démarrage du conteneur (`npx prisma migrate deploy` dans le `Dockerfile` `CMD`).

### Manuellement

1. Crée un **Web Service** avec `Docker` comme environnement.
2. Connecte le repo GitHub (branche `dev`).
3. Renseigne les variables d'environnement (mêmes que ci-dessus).
4. Déploie.

> Le `Dockerfile` expose `ARG DATABASE_URL`, `ARG GOOGLE_CLIENT_ID`, `ARG GOOGLE_CLIENT_SECRET` et `ARG NEXT_PUBLIC_APP_URL` pour que le build Next.js puisse utiliser les variables d'environnement.
>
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

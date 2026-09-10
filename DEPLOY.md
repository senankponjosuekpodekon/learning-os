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

1. Crée un **PostgreSQL** gratuit sur Render.
2. Crée un **Web Service** avec `Docker` comme environnement.
3. Connecte le repo GitHub.
4. Render utilise automatiquement le `Dockerfile` à la racine.
5. Renseigne les variables d'environnement dans l'interface Render.
6. Déclenche le déploiement.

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

Vercel est pris en charge pour le front, mais **la génération PDF avec Chromium ne fonctionne pas nativement** (Puppeteer nécessite un binaire lourd).

Deux options :

- **Option A** : Désactiver la génération de certificats PDF ou remplacer `puppeteer-core` par un service externe (`@sparticuz/chromium`, Browserless, etc.).
- **Option B** : Utiliser `@sparticuz/chromium` et définir `CHROME_PATH=chromium` pour que `puppeteer-core` l'utilise.

Sur Vercel, les variables `DATABASE_URL`, `NEXTAUTH_SECRET` et `NEXT_PUBLIC_APP_URL` sont requises.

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

- `next.config.ts` active `cacheComponents`. Ne modifie pas `export const dynamic` dans les route handlers : il est ignoré dans ce mode.
- Les warnings `HANGING_PROMISE_REJECTION` pendant le build sont liés à Next.js 16 + `auth()` et ne bloquent pas le déploiement.
- N'oublie pas `NEXTAUTH_SECRET` en production.

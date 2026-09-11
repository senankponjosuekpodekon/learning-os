# Déploiement de Learning OS

Architecture : **backend Express** (API) + **frontend Next.js** séparés, base PostgreSQL partagée.

```
┌─────────────┐      ┌──────────────┐      ┌──────────────┐
│  Frontend   │ ───► │   Backend    │ ───► │  PostgreSQL  │
│  Next.js    │      │   Express    │      │  (Neon/...)  │
│  :3002      │      │   :3000      │      └──────────────┘
└─────────────┘      └──────────────┘
```

---

## Variables d'environnement

Copie `env.example` et remplis les valeurs.

### Backend (obligatoires)
- `DATABASE_URL` : PostgreSQL (pooled pour l'app)
- `DIRECT_URL` : PostgreSQL non-pooled (migrations)
- `JWT_SECRET` : secret fort (`openssl rand -base64 32`) — **obligatoire en prod**
- `APP_URL` : URL publique du backend
- `FRONTEND_URL` : URL publique du frontend (CORS + cookies)

### Backend (optionnelles)
- `RESEND_API_KEY` / `EMAIL_FROM` : emails transactionnels
- `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_MONTHLY` / `STRIPE_PRICE_ANNUAL` : paiements
- `AI_PROVIDER` : `ollama` (local) ou `openai` (cloud) — pour la génération IA
- `OLLAMA_URL` / `OLLAMA_MODEL` ou `OPENAI_API_KEY` / `OPENAI_MODEL`
- `CHROME_PATH` : chemin Chromium (certificats PDF)
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` : rate limiting distribué (sinon mémoire)
- `MOULINETTE_USE_DOCKER` : `true` si Docker dispo dans l'environnement

### Frontend
- `NEXT_PUBLIC_API_URL` : URL publique du backend (ex: `https://learning-os-backend.onrender.com`)
- `NEXT_PUBLIC_APP_URL` : URL publique du frontend

---

## Déploiement sur Render (gratuit)

Un blueprint `render.yaml` crée **2 services** :

1. **learning-os-backend** — Docker (`backend/Dockerfile`) :
   - Chromium installé (certificats PDF)
   - Migrations appliquées au démarrage (`prisma migrate deploy`)
   - Health check : `/api/health`
2. **learning-os-frontend** — Docker (`frontend/Dockerfile`) :
   - Build Next.js avec `NEXT_PUBLIC_API_URL` en build arg

### Étapes
1. [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint**
2. Sélectionne le repo et la branche `dev`
3. Renseigne les variables :
   - `DATABASE_URL` / `DIRECT_URL` (Neon ou Render Postgres)
   - `JWT_SECRET` (généré automatiquement)
   - `APP_URL` : `https://learning-os-backend.onrender.com`
   - `FRONTEND_URL` : `https://learning-os-frontend.onrender.com`
   - `NEXT_PUBLIC_API_URL` : `https://learning-os-backend.onrender.com`
   - `NEXT_PUBLIC_APP_URL` : `https://learning-os-frontend.onrender.com`
   - `RESEND_API_KEY`, `STRIPE_*`, `OPENAI_API_KEY` : optionnels
4. **Apply**

> ⚠️ Sur le free tier, les services s'endorment après 15 min d'inactivité (premier chargement lent).

---

## Déploiement local (Docker Compose)

```bash
docker compose up --build
```

- Frontend : http://localhost:3002
- Backend : http://localhost:3000
- PostgreSQL : localhost:5432

---

## CI/CD

- `.github/workflows/ci.yml` : build backend + frontend sur chaque push (main/dev)
- `.github/workflows/deploy.yml` : déclenche le deploy hook Render après CI OK

### Mise en place du CD
1. Crée les 2 services via le blueprint `render.yaml`
2. Pour chaque service : **Settings → Deploy Hook** → copie l'URL
3. GitHub → **Settings → Secrets → Actions** :
   - `RENDER_DEPLOY_HOOK_BACKEND`
   - `RENDER_DEPLOY_HOOK_FRONTEND`
4. Mets à jour `deploy.yml` avec ces secrets

---

## Notes production

- **Cookies** : `sameSite=none` + `secure` en production (frontend et backend sur des domaines différents)
- **Rate limiting** : mémoire par défaut (OK 1 instance) — brancher Upstash Redis pour le multi-instance
- **Ollama** : non disponible sur Render free tier — utiliser `AI_PROVIDER=openai` ou le fallback structuré
- **Moulinette** : `MOULINETTE_USE_DOCKER=false` sur Render (exécution bash locale)

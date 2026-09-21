# Déploiement de Learning OS

Architecture : **frontend Next.js sur Vercel** + **backend Express sur Render** + PostgreSQL (Neon/Render).

```
┌─────────────┐      ┌──────────────┐      ┌──────────────┐
│  Frontend   │ ───► │   Backend    │ ───► │  PostgreSQL  │
│  Next.js    │      │   Express    │      │  (Neon/...)  │
│  (Vercel)   │      │   (Render)   │      └──────────────┘
└─────────────┘      └──────────────┘
```

---

## 1. Backend → Render (à faire en premier)

Le blueprint `render.yaml` crée le service **learning-os-backend** (Docker) :
- Chromium installé (certificats PDF)
- Migrations appliquées au démarrage (`prisma migrate deploy`)
- Health check : `/api/health`

### Étapes
1. [dashboard.render.com](https://dashboard.render.com) → **New** → **Blueprint**
2. Sélectionne le repo et la branche `dev`
3. Renseigne les variables :
   - `DATABASE_URL` / `DIRECT_URL` : PostgreSQL (Neon ou Render Postgres)
   - `JWT_SECRET` : généré automatiquement
   - `APP_URL` : `https://learning-os-backend.onrender.com`
   - `FRONTEND_URL` : `https://learning-os-frontend.vercel.app` (URL Vercel)
   - `RESEND_API_KEY` / `EMAIL_FROM` : optionnel
   - `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_MONTHLY` / `STRIPE_PRICE_ANNUAL` : optionnel
   - `AI_PROVIDER` : `openai` + `OPENAI_API_KEY` (Ollama indisponible sur Render free tier)
4. **Apply** → note l'URL du service : `https://learning-os-backend.onrender.com`

> ⚠️ Sur le free tier, le service s'endort après 15 min d'inactivité (premier chargement lent).

---

## 2. Frontend → Vercel

Le frontend est un projet Next.js autonome dans `frontend/` (`vercel.json` inclus).

### Étapes
1. [vercel.com](https://vercel.com) → **Add New** → **Project**
2. Importe le repo GitHub
3. **Root Directory** : `frontend`
4. Variables d'environnement :
   - `NEXT_PUBLIC_API_URL` : `https://learning-os-backend.onrender.com`
   - `NEXT_PUBLIC_APP_URL` : `https://learning-os-frontend.vercel.app`
5. **Deploy** → note l'URL : `https://learning-os-frontend.vercel.app`

### Après le déploiement
- Mets à jour `FRONTEND_URL` sur Render avec l'URL Vercel (si pas déjà fait)
- Mets à jour `NEXT_PUBLIC_APP_URL` sur Vercel avec l'URL finale (si domaine custom)

---

## 3. Vérification

- `https://learning-os-backend.onrender.com/api/health` → `{"ok":true}`
- `https://learning-os-frontend.vercel.app/` → landing page
- Inscription → email de bienvenue (si Resend configuré)
- Login → dashboard

---

## Variables d'environnement (référence)

### Backend (Render)
| Variable | Requis | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL (pooled ou direct) |
| `DIRECT_URL` | ⬜ | PostgreSQL non-pooled (migrations) — si vide, tombe sur `DATABASE_URL` |
| `JWT_SECRET` | ✅ | `openssl rand -base64 32` |
| `APP_URL` | ✅ | URL publique du backend |
| `FRONTEND_URL` | ✅ | URL publique du frontend (CORS + cookies) |
| `CHROME_PATH` | ✅ | `/usr/bin/chromium` (défini par le Dockerfile) |
| `RESEND_API_KEY` | ⬜ | Emails |
| `EMAIL_FROM` | ⬜ | Expéditeur emails |
| `STRIPE_*` | ⬜ | Paiements |
| `AI_PROVIDER` | ⬜ | `ollama` ou `openai` |
| `OPENAI_API_KEY` | ⬜ | Génération IA cloud |
| `UPSTASH_REDIS_*` | ⬜ | Rate limiting distribué |

### Frontend (Vercel)
| Variable | Requis | Description |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | ✅ | URL du backend |
| `NEXT_PUBLIC_APP_URL` | ✅ | URL du frontend |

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
- `.github/workflows/deploy.yml` : déclenche les deploy hooks Render après CI OK

### Mise en place du CD
1. Render : **Settings → Deploy Hook** du service backend → copie l'URL
2. GitHub → **Settings → Secrets → Actions** : `RENDER_DEPLOY_HOOK_BACKEND`
3. Vercel : le déploiement est automatique sur push (connexion Git)

---

## Notes production

- **Cookies** : `sameSite=none` + `secure` en production (frontend et backend sur des domaines différents) — géré automatiquement
- **Rate limiting** : mémoire par défaut (OK 1 instance) — brancher Upstash Redis pour le multi-instance
- **Ollama** : non disponible sur Render free tier — utiliser `AI_PROVIDER=openai` ou le fallback structuré
- **Moulinette** : `MOULINETTE_USE_DOCKER=false` sur Render (exécution bash locale)

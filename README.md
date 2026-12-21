<div align="center">

# Learning OS

Plateforme de reconversion pilotée par IA (Next.js 16, Prisma, PostgreSQL) inspirée des parcours Coding Academy. Le produit combine onboarding, modules pratiques, moulinette, suivi GPA/seriousness et outils admin/pédagogiques.

</div>

## Sommaire

1. [Stack & Architecture](#stack--architecture)
2. [Fonctionnalités principales](#fonctionnalités-principales)
3. [Prérequis & Installation](#prérequis--installation)
4. [Variables d'environnement](#variables-denvironnement)
5. [Commandes utiles](#commandes-utiles)
6. [Sécurité & Fiabilité](#sécurité--fiabilité)
7. [Tests & CI/CD](#tests--cicd)
8. [Roadmap / Sprints](#roadmap--sprints)

## Stack & Architecture

| Couche | Choix |
| --- | --- |
| Frontend | Next.js 16 (App Router) + React 19 déployé sur Vercel |
| Backend | Express.js 5 + TypeScript déployé sur VPS (Docker, `deploy/vps`) |
| UI | Tailwind CSS 4 + composants maison |
| Auth | JWT custom + Google OAuth (Passport.js, express-session) |
| DB | PostgreSQL (Prisma ORM) |
| AI | OpenAI-compatible (Groq en prod) primaire, Ollama en fallback automatique |
| Notifications temps réel | SSE custom |
| State | Pas de store global (Pinia/Vuex inutiles ici) — React `useState` / `useContext` |

Arborescence clé :

```
learning-os/
  frontend/           # Application Next.js (public + dashboard + admin)
    src/app/          # Routes
    src/lib/          # API client, helpers
  backend/            # API Express
    src/routes/       # Endpoints (auth, modules, submissions, notifications…)
    src/lib/          # Services (auth, db, IA, rate-limit…)
  prisma/
    schema.prisma     # Modèle de données
    seed.ts           # Données d'exemple
```

## Fonctionnalités principales

- **Guided projects (format IBM Skills Network)** : l'unité d'apprentissage est un projet guidé à étapes, pas une vidéo — instructions markdown, workspace fichiers, vérification automatique par étape dans un sandbox Docker isolé (`--network none`, capabilities retirées). Trois types de checks : `COMMAND` (tests cachés `.cjs`, sortie masquée à l'apprenant), `FILE_ASSERT` (artefact structuré : JSON, document), `AI_REVIEW` (correction IA avec grille d'évaluation et seuil). Lint éditorial bloquant la publication (`pourquoi` obligatoire, exercice final ouvert, ≤ 70 min…).
- **Génération IA de guided projects** : `POST /api/admin/projects/generate` produit un brouillon relu dans l'éditeur admin (`/admin/projects`) — jamais publié sans relecture humaine ; génération automatique de drafts à la création d'une track.
- Onboarding + entry test avec scoring automatique
- Dashboard apprenant : modules, exercices, soumissions, IA review, notifications
- Admin : gestion promos, modules, offres entreprises, modération forum
- Suivi pédagogique : GPA, seriousness score, certificats auto
- IA review : génération de questions + scoring par Ollama/OpenAI
- Notifications temps réel (SSE) et feed apprenant
- Parcours public : `/about`, `/domains`, `/track/[slug]`, onboarding wizard `/onboarding` avec CTA vers test d'entrée
- SEO prêt pour prod : métadonnées Next 16, JSON-LD (Organisation + Program), sitemap dynamique (`/sitemap.xml`), robots.txt custom
- Vérification de certificats : page publique `/verify/[code]` (QR + partage direct) et API `GET /api/certificate/verify?code=LOS-XXXX` pour intégration externe

### Vérification & partage des certificats

1. **Génération** : l'apprenant déclenche `/api/certificate/generate` depuis son dashboard lorsqu'il dépasse le GPA requis. Le PDF inclut désormais un QR code renvoyant vers `/verify/[code]`.
2. **Page publique** : `/verify/[code]` affiche nom, parcours, GPA, score et date + boutons "Ouvrir" / "Copier" pour partager l'URL et le code.
3. **API JSON** :
   ```http
   GET /api/certificate/verify?code=LOS-ABCD-1234
   → {
        "verificationCode": "LOS-ABCD-1234",
        "holder": "Jane Doe",
        "track": "Product Engineer",
        "finalGpa": 16.4,
        "score": 82,
        "publicUrl": "https://learning-os.com/verify/LOS-ABCD-1234"
      }
   ```
4. **Dashboard** : chaque certificat possède les actions PDF / Vérifier / Copier. La carte d'éligibilité propose aussi un raccourci vers la page publique pour préparer les partages RH.

## Prérequis & Installation

1. **Prérequis** : Node.js 22+, npm, PostgreSQL 15+.
2. **Cloner** le repo.
3. **Backend** :
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # remplir DB, JWT_SECRET, FRONTEND_URL, etc.
   npx prisma generate
   npx prisma db push
   npm run dev
   ```
4. **Frontend** (dans un autre terminal) :
   ```bash
   cd frontend
   npm install
   cp .env.example .env.local
   # remplir NEXT_PUBLIC_API_URL
   npm run dev
   ```
5. **Données démo** (optionnel) :
   ```bash
   cd backend
   npm run seed
   ```

## Variables d’environnement

### Backend (`backend/.env`)

- **Base de données** : `DATABASE_URL`, `DIRECT_URL`
- **Auth** : `JWT_SECRET`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **CORS / App** : `APP_URL`, `FRONTEND_URL` (peut contenir plusieurs origines séparées par des virgules)
- **Uploads & Emails** : `UPLOADTHING_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`
- **Paiements** : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_ANNUAL`
- **IA** : `AI_PROVIDER` (`openai` ou `ollama`, l'autre sert de fallback), `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` (endpoint compatible OpenAI, ex. Groq `https://api.groq.com/openai/v1`), `OLLAMA_URL` (+ `OLLAMA_CF_ACCESS_CLIENT_ID/SECRET` si derrière Cloudflare Access)
- **Divers** : `REDIS_URL`, `CHROME_PATH`

### Frontend (`frontend/.env.local`)

- `NEXT_PUBLIC_API_URL` : URL du backend (prod : `https://api-learning-os.stiamond.net`)

> Tip : générer `JWT_SECRET` et `SESSION_SECRET` avec `openssl rand -base64 32`.

## Commandes utiles

### Frontend

| Commande | Description |
| --- | --- |
| `npm run dev` | Dev server Next.js |
| `npm run build` | Build production |
| `npm run start` | Lancer le build |
| `npm run lint` | ESLint |
| `npm run type-check` | `tsc --noEmit` |
| `npm run test` | Tests unitaires Vitest |

### Backend

| Commande | Description |
| --- | --- |
| `npm run dev` | Dev server Express |
| `npm run build` | Build TypeScript |
| `npm run start` | Lancer le build |
| `npm run type-check` | `tsc --noEmit` |
| `npm run test` | Tests unitaires Vitest |
| `npm run seed` | Peupler la base |
| `npm run migrate` | Appliquer les migrations Prisma |

## Sécurité & Fiabilité

- Garde de routes (`frontend/src/proxy.ts`, Next 16) : filtre de confort qui protège `/dashboard` et `/admin` + redirections role-based
- Headers renforcés dans `next.config.ts` : `CSP`, `HSTS`, `Permissions-Policy`, `Referrer-Policy`
- Rate limiting via Redis (`backend/src/lib/rate-limit.ts`) appliqué sur `login`, `register`, `submissions`, etc.
- Authentification cross-domain : le frontend pose le cookie `auth-token` après réception du JWT
- SEO / Accessibilité : JSON-LD injecté sur les pages publiques, sitemap Next 16 (`src/app/sitemap.ts`), robots.txt (`src/app/robots.txt`)
- Pages d'erreur globales (`error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx`)
- Validation des inputs via Prisma & schémas (ex. `registerSchema`)
- Secrets isolés dans `.env.local` (ne jamais committer)

### Mode proxy / cookie httpOnly (recommandé en production)

Définir `NEXT_PUBLIC_API_PROXY=true` (et `NEXT_PUBLIC_API_URL` = URL réelle de l'API) côté frontend, et `AUTH_COOKIE_SAMESITE=lax` côté API.
Le navigateur appelle alors `/backend/*` (rewrite Next.js), le JWT vit dans un cookie httpOnly posé par l'API et n'est plus lisible par JavaScript.
Sans cette variable, le comportement historique (cookie JS + Bearer) est conservé. Vérifier le streaming SSE (notifications, soumissions) après activation.

### Autres points de sécurité

- Journal d'audit en base (`audit_logs`, lecture SUPER_ADMIN : `GET /api/admin/audit-logs`).
- CSP complète en `Report-Only` (voir `frontend/next.config.mjs`) : passer en enforcement après observation.
- Sandbox Chromium : `CHROMIUM_SANDBOX=true` retire `--no-sandbox` (nécessite un conteneur non-root adapté).
- `DISABLE_PAYMENT` ne doit jamais être activé en production (ignoré si `NODE_ENV=production`).
- Double authentification TOTP (profil → Confidentialité). `REQUIRE_2FA_FOR_ADMINS=true` l'impose aux admins : à activer seulement après configuration par chaque admin.
- `AI_GLOBAL_DAILY_LIMIT` (défaut 5000) : plafond global d'appels IA sur 24 h.
- Révocation de sessions : changement de mot de passe et « se déconnecter partout » (`POST /api/auth/logout-all`).
- Exploitation (sauvegardes, durcissement serveur, DNS email, test de charge) : voir `deploy/vps/HARDENING.md`.

## Tests & CI/CD

- Tests unitaires : Vitest (`src/lib/__tests__/review.test.ts`)
- Vérification certificats :
  - `src/lib/__tests__/certificate-verify-api.test.ts` (API JSON `/api/certificate/verify`)
  - `src/lib/__tests__/certificate-download-api.test.ts` (PDF `/api/certificate/[code]`)
  - `src/app/verify/[code]/page.test.tsx` (SSR render + fallback `notFound`)
- Qualité : `npm run lint`, `npm run type-check`, `npm run build`
- CI GitHub Actions : `.github/workflows/ci.yml` → installe deps, lance `type-check`, `build`, `lint`, `test`, synchronise Prisma avec Postgres ephemeral

## Déploiement

- **Frontend** : Vercel (auto-deploy sur `dev`)
  - Variable requise : `NEXT_PUBLIC_API_URL` (ex. `https://api-learning-os.stiamond.net`)
- **Backend** : VPS stiamond (Docker) — **déploiement automatique** : un cron sur le VPS exécute `deploy/vps/deploy.sh` toutes les 5 minutes ; chaque merge sur `dev` déclenche rebuild → `prisma migrate deploy` → recreate du conteneur.
  - L'API tourne en **non-root** et pilote les sandboxes via un **proxy Docker filtrant** (`docker-proxy`, tecnativa/docker-socket-proxy) — le socket brut n'est plus monté.
  - Base PostgreSQL sur le VPS ; sauvegardes quotidiennes chiffrables via `deploy/vps/backup.sh` (rétention 14 j).
  - Exploitation : `deploy/vps/HARDENING.md`, healthcheck `deploy/vps/healthcheck.sh`.

Voir `DEPLOY.md` pour le guide détaillé.

## Roadmap / Sprints

Le fichier `todo.md` liste l'audit complet. Sprint 1 (sécurité & production) inclut :

1. Middleware rôle + authentification ✅
2. Pages d'erreur / not-found / loading ✅
3. Headers CSP/HSTS/Permissions ✅
4. README & env example documentés ✅
5. Rate limiting API critiques ✅
6. Prochaines étapes : `.env.example` à maintenir, README à enrichir selon les features ajoutées, et appliquer le rate limit aux autres routes sensibles (auth login, reviews…).

Pour les sprints suivants (pages publiques, certificats, admin complet, notifications, reviewer/pédagogue…), se référer à `todo.md` (sections 13+). Chaque sprint cible ~1 semaine d’implémentation.

---

Besoin d'aide ? Ouvrir une issue ou pinguer l'équipe Learning OS.

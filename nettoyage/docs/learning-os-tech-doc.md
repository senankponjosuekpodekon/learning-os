# Learning OS — Documentation Technique Complète

> Architecture, Stack, Design System, Infrastructure
> Application scalable, modulable et évolutive
> Dernière mise à jour : Juin 2026

---

## 1. Vue d'ensemble de l'architecture

### Principe directeur
> **Monorepo modulaire** — une seule base de code, des modules indépendants, une scalabilité horizontale native.

```
┌─────────────────────────────────────────────────────────────────┐
│                        LEARNING OS                              │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    FRONTEND (Next.js 14)                  │  │
│  │  App Router │ Server Components │ Client Components       │  │
│  │  TailwindCSS │ shadcn/ui │ Framer Motion                  │  │
│  └──────────────────────┬───────────────────────────────────┘  │
│                         │ HTTP / WebSocket                      │
│  ┌──────────────────────▼───────────────────────────────────┐  │
│  │                  API LAYER (Next.js API Routes)           │  │
│  │  REST API │ tRPC (type-safe) │ WebSocket (temps réel)     │  │
│  └──────────────────────┬───────────────────────────────────┘  │
│                         │                                       │
│  ┌──────────────────────▼───────────────────────────────────┐  │
│  │                  BUSINESS LOGIC LAYER                     │  │
│  │  Services │ Use Cases │ Domain Logic                      │  │
│  └──────────────────────┬───────────────────────────────────┘  │
│                         │                                       │
│  ┌──────────────────────▼───────────────────────────────────┐  │
│  │                  DATA ACCESS LAYER                        │  │
│  │  Prisma ORM │ PostgreSQL │ Redis (cache)                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │   AI ENGINE  │  │  FILE STORE  │  │   NOTIFICATION SVC   │  │
│  │  OpenAI API  │  │   Uploadthing│  │   Resend (email)     │  │
│  │  Génération  │  │   PDF / Code │  │   Push notifications │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Stack technique — choix et justifications

### Frontend

| Technologie | Version | Rôle | Justification |
|---|---|---|---|
| **Next.js** | 14+ | Framework React full-stack | App Router, SSR/SSG, API routes intégrées |
| **React** | 18+ | UI Library | Ecosystème, Server Components |
| **TypeScript** | 5+ | Typage statique | Fiabilité, maintenabilité, scalabilité |
| **TailwindCSS** | 3+ | Styling utility-first | Rapide, cohérent, purge CSS auto |
| **shadcn/ui** | latest | Composants UI | Accessibles, personnalisables, pas de dépendance lourde |
| **Framer Motion** | 11+ | Animations | UX fluide, transitions de page |
| **Lucide React** | latest | Icônes | Cohérent, léger, tree-shakable |
| **Recharts** | 2+ | Graphiques GPA/progression | Léger, React-natif |

### Backend

| Technologie | Version | Rôle | Justification |
|---|---|---|---|
| **Next.js API Routes** | 14+ | API REST | Co-localisé avec le front, déploiement simplifié |
| **tRPC** | 11+ | API type-safe | End-to-end typesafety sans code gen |
| **Prisma** | 5+ | ORM | Type-safe, migrations, Studio UI |
| **PostgreSQL** | 16+ | Base de données | Relationnel robuste, JSON natif, scalable |
| **NextAuth.js** | 5+ | Authentification | Multi-provider, sessions, JWT |
| **Redis** | 7+ | Cache & sessions | Performance, rate limiting |
| **Socket.io** | 4+ | Temps réel | Notifications, feedback Moulinette live |

### IA & Services externes

| Service | Rôle |
|---|---|
| **OpenAI GPT-4o** | Génération de parcours et PDFs (template Epitech) |
| **OpenAI GPT-4o** | IA Review (questions sur les livrables) |
| **Uploadthing** | Upload de PDFs, livrables, avatars |
| **Resend** | Emails transactionnels (relances, notifications, certificats) |
| **Stripe** | Paiements (abonnements, paiement unique) |
| **Puppeteer** | Génération de PDFs (certificats, sujets de modules) |

---

## 3. Structure du projet

```
learning-os/
│
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── (public)/                 # Routes publiques (non authentifiées)
│   │   │   ├── page.tsx              # Page d'accueil
│   │   │   ├── domains/              # Catalogue des domaines
│   │   │   ├── track/[slug]/         # Page d'un parcours
│   │   │   └── auth/                 # Login, Register, Onboarding
│   │   │
│   │   ├── (learner)/                # Routes apprenant (auth requise)
│   │   │   ├── dashboard/            # Dashboard apprenant
│   │   │   ├── track/[slug]/         # Parcours en cours
│   │   │   ├── module/[code]/        # Page d'un module
│   │   │   ├── promo/                # Forum et communauté
│   │   │   └── profile/[id]/         # Profil public
│   │   │
│   │   ├── (admin)/                  # Routes admin (role ADMIN)
│   │   │   ├── dashboard/            # Dashboard admin
│   │   │   ├── domains/              # Gestion domaines
│   │   │   ├── tracks/               # Gestion parcours
│   │   │   ├── modules/              # Gestion modules
│   │   │   ├── promos/               # Gestion promos
│   │   │   └── users/                # Gestion utilisateurs
│   │   │
│   │   ├── (reviewer)/               # Routes reviewer (role REVIEWER)
│   │   │   ├── dashboard/            # Dashboard reviewer
│   │   │   ├── reviews/              # Reviews planifiées
│   │   │   └── history/              # Historique reviews
│   │   │
│   │   └── api/                      # API Routes
│   │       ├── auth/                 # NextAuth endpoints
│   │       ├── trpc/                 # tRPC handler
│   │       └── webhooks/             # Stripe, GitHub webhooks
│   │
│   ├── components/                   # Composants React
│   │   ├── ui/                       # shadcn/ui (auto-généré)
│   │   ├── layout/                   # Navbar, Sidebar, Footer
│   │   ├── dashboard/                # Composants dashboard
│   │   ├── module/                   # Composants module/examen
│   │   ├── promo/                    # Composants forum/communauté
│   │   └── shared/                   # Composants réutilisables
│   │
│   ├── server/                       # Logique serveur
│   │   ├── api/                      # tRPC routers
│   │   │   ├── routers/
│   │   │   │   ├── user.ts
│   │   │   │   ├── track.ts
│   │   │   │   ├── module.ts
│   │   │   │   ├── submission.ts
│   │   │   │   ├── promo.ts
│   │   │   │   ├── review.ts
│   │   │   │   └── certificate.ts
│   │   │   └── root.ts               # Root router
│   │   │
│   │   ├── services/                 # Business logic
│   │   │   ├── gpa.service.ts        # Calcul GPA
│   │   │   ├── seriousness.service.ts # Score sérieux
│   │   │   ├── moulinette.service.ts # Correction automatique
│   │   │   ├── ai-generator.service.ts # Génération IA
│   │   │   ├── certificate.service.ts # Génération certificats
│   │   │   └── notification.service.ts # Emails & notifications
│   │   │
│   │   └── db/                       # Accès données
│   │       ├── prisma.ts             # Client Prisma singleton
│   │       └── seed.ts               # Données initiales
│   │
│   ├── lib/                          # Utilitaires
│   │   ├── auth.ts                   # Config NextAuth
│   │   ├── utils.ts                  # Helpers généraux
│   │   ├── validations.ts            # Schémas Zod
│   │   └── constants.ts              # Constantes globales
│   │
│   ├── hooks/                        # React custom hooks
│   │   ├── use-gpa.ts
│   │   ├── use-progress.ts
│   │   └── use-notifications.ts
│   │
│   └── types/                        # Types TypeScript globaux
│       ├── index.ts
│       └── next-auth.d.ts            # Extension types NextAuth
│
├── prisma/
│   ├── schema.prisma                 # Schéma de base de données
│   ├── migrations/                   # Migrations automatiques
│   └── seed.ts                       # Données initiales
│
├── public/                           # Assets statiques
│   ├── fonts/
│   ├── images/
│   └── icons/
│
├── .env.local                        # Variables d'environnement
├── .env.example                      # Template variables
├── next.config.ts                    # Config Next.js
├── tailwind.config.ts                # Config Tailwind
├── tsconfig.json                     # Config TypeScript
└── package.json
```

---

## 4. Design System

### Palette de couleurs

```css
/* Couleurs principales */
--primary:        #6366F1  /* Indigo — couleur principale Learning OS */
--primary-dark:   #4F46E5  /* Indigo foncé — hover states */
--secondary:      #0EA5E9  /* Sky blue — accents */
--accent:         #F59E0B  /* Amber — badges, highlights */

/* Statuts */
--success:        #10B981  /* Vert — validé, OK */
--warning:        #F59E0B  /* Orange — en cours, attention */
--error:          #EF4444  /* Rouge — KO, erreur */
--info:           #3B82F6  /* Bleu — information */

/* Neutres */
--background:     #0F0F1A  /* Fond dark principal */
--surface:        #1A1A2E  /* Cartes, panels */
--surface-2:      #252540  /* Hover, borders */
--text-primary:   #F1F5F9  /* Texte principal */
--text-secondary: #94A3B8  /* Texte secondaire */
--border:         #2D2D4E  /* Bordures */
```

### Thème — Dark par défaut, Light optionnel

Learning OS adopte un **design sombre** (dark mode) par défaut :
- Référence visuelle : Linear, Vercel Dashboard, GitHub
- Sentiment : sérieux, professionnel, tech
- Confort pour les longues sessions de travail (22h42 oblige 😄)

### Typographie

```css
/* Polices */
--font-sans:  'Inter'        /* Corps de texte, UI */
--font-mono:  'JetBrains Mono' /* Code, modules tech */
--font-display: 'Cal Sans'   /* Titres, hero */

/* Tailles (scale Tailwind) */
--text-xs:   12px
--text-sm:   14px
--text-base: 16px
--text-lg:   18px
--text-xl:   20px
--text-2xl:  24px
--text-3xl:  30px
--text-4xl:  36px
```

### Composants clés du Design System

```
ATOMS (shadcn/ui + custom)
├── Button (primary, secondary, ghost, destructive)
├── Badge (validé, en cours, bloqué, KO)
├── Input, Textarea, Select
├── Avatar
├── Progress bar (GPA, module progression)
└── Tooltip

MOLECULES
├── ModuleCard (code, titre, statut, score)
├── GPAWidget (gauge circulaire)
├── SeriousnessWidget (4 sous-scores)
├── SubmissionFeedback (scripts OK/KO)
├── ForumPost
├── PromoRanking
└── NotificationItem

ORGANISMS
├── Navbar (logo, navigation, profil)
├── Sidebar (navigation mobile/desktop)
├── DashboardLayout
├── ModulePageLayout (onglets : PDF, Exercices, Examen)
├── TrackProgress (timeline des modules)
└── PromoForum (posts, replies, catégories)

PAGES
├── LandingPage
├── DomainCatalog
├── TrackDetail
├── Dashboard
├── ModulePage
├── AdminDashboard
└── ReviewerDashboard
```

### Grille et espacements

```
Système : 8px base grid
Breakpoints :
  sm:  640px   (Mobile landscape)
  md:  768px   (Tablette)
  lg:  1024px  (Desktop)
  xl:  1280px  (Large desktop)
  2xl: 1536px  (Ultra wide)

Layout :
  Sidebar : 240px (collapsed: 64px)
  Content max-width : 1200px
  Card padding : 24px
  Section gap : 32px
```

---

## 5. Architecture de la base de données

### Configuration PostgreSQL locale

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/learning_os_db"
```

### Stratégie de migration

```bash
# Développement
npx prisma migrate dev --name init

# Production
npx prisma migrate deploy

# Studio (interface visuelle)
npx prisma studio
```

### Stratégie d'indexation

```sql
-- Performance critique
CREATE INDEX idx_enrollment_user_track   ON enrollments(user_id, track_id);
CREATE INDEX idx_module_progress         ON module_progresses(enrollment_id, status);
CREATE INDEX idx_submission_user_module  ON submissions(user_id, module_id, submitted_at);
CREATE INDEX idx_forum_posts_promo       ON forum_posts(promo_id, created_at DESC);
CREATE INDEX idx_gpa_enrollment          ON gpas(enrollment_id);
CREATE INDEX idx_market_skills_domain    ON market_skills(domain_id, horizon);
CREATE INDEX idx_users_email             ON users(email);
```

### Stratégie de cache (Redis)

```
Clés cachées :
├── gpa:{enrollmentId}              TTL: 5 min
├── leaderboard:{promoId}           TTL: 1h (MAJ hebdo)
├── track:{slug}                    TTL: 1h
├── domain:catalog                  TTL: 24h
└── user:session:{userId}           TTL: session durée
```

---

## 6. Architecture API (tRPC)

### Principe

tRPC permet un appel de fonction serveur depuis le client **avec TypeScript end-to-end** — pas de schéma à maintenir, pas de code generation.

```typescript
// Serveur — définition
const trackRouter = createTRPCRouter({
  getBySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.track.findUnique({ where: { slug: input.slug } })
    }),
})

// Client — appel type-safe
const { data } = api.track.getBySlug.useQuery({ slug: "dev-web" })
// data est automatiquement typé Track
```

### Routers principaux

```
api/
├── user          getCurrent, updateProfile, getPublicProfile
├── track         getAll, getBySlug, enroll, getProgress
├── module        getByCode, getProgress, unlock
├── submission    submit, getHistory, getFeedback
├── exam          getByModule, submitAnswer
├── gpa           getCurrent, getHistory
├── promo         getMyPromo, getLeaderboard, getEvents
├── forum         getPosts, createPost, reply, flag
├── review        getScheduled, submit, getHistory
├── certificate   get, verify, generate
└── admin         (sous-router protégé ADMIN)
    ├── domain    create, update, delete
    ├── track     create, update, publish
    ├── module    create, update, generateAI
    └── users     getAll, suspend, alert
```

---

## 7. Sécurité

### Authentification — NextAuth.js v5

```
Providers supportés :
├── Email + Password (credentials)
├── Google OAuth
└── (Phase 2) LinkedIn OAuth

Stratégie de session : JWT
Durée session : 7 jours (renouvelable)
```

### Autorisation — middleware par rôle

```typescript
// Middleware Next.js — protection des routes
export const config = {
  matcher: [
    "/dashboard/:path*",    // → LEARNER+
    "/admin/:path*",        // → ADMIN+
    "/reviewer/:path*",     // → REVIEWER+
  ]
}

// Vérification dans tRPC
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.session.user.role !== "ADMIN") throw new TRPCError({ code: "FORBIDDEN" })
  return next()
})
```

### Sécurité des données

```
├── Mots de passe : bcrypt (rounds: 12)
├── Variables sensibles : .env.local (jamais committé)
├── Rate limiting : Redis (100 req/min par IP)
├── CSRF : NextAuth natif
├── SQL Injection : impossible via Prisma (requêtes paramétrées)
├── XSS : React échappement natif + Content-Security-Policy
├── Uploads : validation type MIME + taille max (10MB)
└── API Keys IA : côté serveur uniquement (jamais exposées au client)
```

---

## 8. Temps réel — Socket.io

### Événements temps réel

```typescript
// Événements émis par le serveur
SUBMISSION_CORRECTING    // Correction en cours
SUBMISSION_SCRIPT_RESULT // Résultat d'un script (OK/KO + feedback)
SUBMISSION_COMPLETED     // Correction terminée, note finale
MODULE_UNLOCKED          // Nouveau module débloqué
GPA_UPDATED              // GPA mis à jour
REVIEW_SCHEDULED         // Review planifiée
PROMO_NEW_POST           // Nouveau post dans le forum
DEADLINE_REMINDER        // Rappel deadline 1h avant 22h42
```

### Utilisation côté client

```typescript
// Hook custom
const { scriptResults, finalScore } = useMoulinetteSocket(submissionId)

// Affichage en temps réel sur la page module
// Script 1 ✅ → Script 2 ❌ → Feedback immédiat
```

---

## 9. Moteur de correction — La Moulinette

### Architecture

```
Apprenant push sur GitHub (webhook) ou upload fichier
        │
        ▼
┌─────────────────────────────────────────────────────┐
│              MOULINETTE SERVICE                     │
│                                                     │
│  1. Récupération du livrable                        │
│     (GitHub API ou fichier uploadé)                 │
│                                                     │
│  2. Exécution des scripts de test                   │
│     (sandboxé dans un container isolé)              │
│                                                     │
│  3. Évaluation séquentielle                         │
│     Script 1 KO → arrêt + feedback                 │
│     Script 1 OK → Script 2...                       │
│                                                     │
│  4. Calcul de la note /20                           │
│                                                     │
│  5. Émission WebSocket → client                     │
│     (résultat en temps réel)                        │
│                                                     │
│  6. Persistance en base                             │
│     (Submission + ModuleProgress)                   │
└─────────────────────────────────────────────────────┘
        │
        ▼
  GPA recalculé → SeriousnessScore mis à jour
```

### Sandbox d'exécution

```
Domaines tech (code) :
→ Docker container isolé (pas d'accès réseau/filesystem)
→ Timeout : 30 secondes max par script
→ Langages supportés : HTML/CSS, JS, Python, PHP, SQL

Domaines non-tech (rapport, présentation) :
→ Analyse NLP via OpenAI
→ Vérification structure, longueur, critères sémantiques
→ Score sur grille pondérée
```

---

## 10. Moteur IA — Génération de contenu

### Génération d'un module complet

```typescript
// Paramètres d'entrée
interface GenerateModuleInput {
  domain: string         // "Automates Industriels"
  track: string          // "Automaticien PLC"
  moduleTitle: string    // "Introduction à TIA Portal"
  level: ModuleLevel     // BEGINNER | INTERMEDIATE | ADVANCED
  durationDays: number   // 3
  deliverableType: string // "CODE" | "REPORT" | "QUIZ"
  language: Language     // FR | EN
  gpaWeight: number      // 1-5
  prerequisites: string[] // Modules précédents validés
  businessContext?: string // "axer sur l'industrie automobile"
}

// Output
interface GeneratedModule {
  header: ModuleHeader
  introduction: string
  objectives: string[]       // 3-7 objectifs mesurables
  prerequisites: string[]
  theory: TheorySection[]    // Concepts du simple au complexe
  exercises: Exercise[]      // 3 niveaux : découverte/appli/défi
  exam: ExamSection          // Barème + critères Moulinette
  skills: string[]           // Compétences validées
  resources: Resource[]      // Optionnel
  pdfContent: string         // Markdown → PDF via Puppeteer
}
```

### Prompt système (extrait)

```
Tu es un pédagogue expert qui rédige des sujets de formation
pour Learning OS, en suivant strictement le template Epitech.

RÈGLES ABSOLUES :
1. Le contenu est auto-suffisant — aucune ressource externe requise
2. Ton direct et professionnel, jamais académique
3. Tous les exemples sont ancrés dans le domaine {{domain}}
4. Les critères de réussite sont objectivement vérifiables
5. Progression stricte : simple → complexe
6. L'exercice Défi ne bloque jamais la progression
7. Maximum 1 point d'attention par module

STRUCTURE OBLIGATOIRE : [template 9 blocs]
```

---

## 11. Génération de certificats

### Pipeline

```
GPA ≥ seuil + Stage validé (si applicable)
        │
        ▼
certificate.service.ts
├── Collecte des données (compétences, scores, dates)
├── Génération HTML template personnalisé
├── Puppeteer → PDF haute qualité
├── Upload sur Uploadthing
├── Enregistrement en base (URL + verificationCode)
└── Email envoyé à l'apprenant (Resend)
```

### Contenu du certificat

```
╔══════════════════════════════════════════════════════════╗
║                    LEARNING OS                           ║
║              CERTIFICAT DE COMPÉTENCES                   ║
╠══════════════════════════════════════════════════════════╣
║  Décerne à : [Prénom Nom]                                ║
║  Le certificat : [Nom du parcours]                       ║
║  GPA final : [X.X / 20]                                  ║
║  Score de sérieux : [XX / 100]                           ║
║                                                          ║
║  Compétences acquises :                                  ║
║  ✓ [Compétence 1]                                        ║
║  ✓ [Compétence 2]                                        ║
║  ...                                                     ║
║                                                          ║
║  Délivré le : [Date]                                     ║
║  Entreprise partenaire : [Nom si stage]                  ║
║                                                          ║
║  Code de vérification : LOS-XXXX-XXXX                    ║
║  Vérifier sur : learning-os.io/verify/[code]             ║
╚══════════════════════════════════════════════════════════╝
```

### Vérification publique & partage

1. **Page `/verify/[code]`**
   - Route App Router server-side qui normalise le `verificationCode` (uppercase) puis charge `Certificate`, `User` et `Track`.
   - UI : statut validé, détenteur, parcours, cible métier, date, score (GPA converti en %).
   - CTA intégrés : `CopyButton` pour le code, lien "Ouvrir" + `CopyButton` pour l’URL publique, bloc support.

2. **API JSON `/api/certificate/verify?code=LOS-XXXX-XXXX`**
   - Endpoint GET sans auth, destiné aux partenaires RH.
   - Exemple :
     ```json
     {
       "verificationCode": "LOS-ABCD-1234",
       "publicUrl": "https://learning-os.com/verify/LOS-ABCD-1234",
       "holder": "Jane Doe",
       "track": "AI Product Engineer",
       "targetJob": "Ingénieur Produit IA",
       "finalGpa": 16.4,
       "seriousnessScore": 92,
       "score": 82,
       "issuedAt": "2026-06-21T18:30:00.000Z"
     }
     ```
   - Implémentation : requêtes Prisma séparées (`user`, `track`) pour éviter les `include` non supportés.

3. **QR code dans le PDF**
   - `src/lib/certificate.ts` génère un QR (lib `qrcode`) et l’injecte dans le footer.
   - URL calculée via `NEXT_PUBLIC_APP_URL ?? "https://learning-os.com"`.

4. **Actions dans le dashboard / profil public**
   - Chaque certificat expose : PDF, Vérifier (ouvre `/verify`), Copier (code/URL).
   - Spotlight sur la colonne gauche du dashboard : code + lien public + bouton copier.
   - La carte d’éligibilité rappelle de partager l’URL dès la génération.

5. **Sécurité / quotas**
   - Format de code : `LOS-${hex}-${hex}` (8 caractères hex, uppercase).
   - Rate limit : `/api/certificate/generate` (3 req / 10 min / user) + middleware global.
   - Vérification = lecture seule, aucune donnée sensible additionnelle.

6. **Notifications email**
   - `sendCertificateEmail` (Resend) est déclenché après `db.certificate.create`.
   - Contenu : GPA, code, CTA PDF et lien `/verify/<code>`.

---

## 12. Notifications & Emails

### Événements qui déclenchent une notification

| Événement | Canal | Timing |
|---|---|---|
| Brief du jour | Email + Push | 09h00 heure locale |
| Deadline dans 2h | Push | 20h42 |
| Deadline passée (oubli) | Email | 22h43 |
| Script KO détecté | Push temps réel | Immédiat |
| Module validé | Push + Email | Immédiat |
| Review planifiée | Email | 24h avant |
| Inactivité 3 jours | Email | Automatique |
| Inactivité 7 jours | Email + alerte admin | Automatique |
| Nouveau post forum | Push | Immédiat |
| GPA mis à jour | Push | Immédiat |
| Certificat généré | Email + Push | Immédiat |

---

## 13. Scalabilité — comment l'app grandit

### Niveau 1 — Monolithe modulaire (Phase 1 & 2)
```
Une seule app Next.js
PostgreSQL local → Cloud (Supabase/Neon)
Tout en un → simple à développer et déployer
Supporte : 0 → ~10 000 apprenants
```

### Niveau 2 — Services découplés (Phase 3+)
```
Si besoin de scale :
├── Moulinette → microservice séparé (Docker)
│   Raison : isolation sécurité + ressources CPU intensives
├── AI Generator → microservice séparé
│   Raison : coûts IA isolés, rate limiting indépendant
├── Notifications → queue (BullMQ + Redis)
│   Raison : fiabilité, retry automatique
└── File storage → CDN (Cloudflare R2)
    Raison : performance globale (FR + Afrique)
```

### Niveau 3 — Global (Phase 4+)
```
Multi-région PostgreSQL (read replicas)
Edge functions pour l'Afrique (latence réduite)
CDN assets statiques
Kubernetes si > 100k apprenants
```

---

## 14. Variables d'environnement

```env
# Base de données
DATABASE_URL="postgresql://postgres:password@localhost:5432/learning_os_db"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="[générer avec: openssl rand -base64 32]"

# Google OAuth
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# IA
OPENAI_API_KEY=""

# Fichiers
UPLOADTHING_SECRET=""
UPLOADTHING_APP_ID=""

# Emails
RESEND_API_KEY=""
EMAIL_FROM="noreply@learning-os.io"

# Paiements (Phase 2)
STRIPE_SECRET_KEY=""
STRIPE_WEBHOOK_SECRET=""
STRIPE_PUBLISHABLE_KEY=""

# Redis (Phase 2)
REDIS_URL="redis://localhost:6379"

# App
NEXT_PUBLIC_APP_URL="http://localhost:3000"
NODE_ENV="development"
```

---

## 15. Commandes de développement

```bash
# Installation
npm install

# Base de données
npx prisma generate          # Génère le client Prisma
npx prisma migrate dev        # Crée la migration + applique
npx prisma db seed            # Seed données initiales
npx prisma studio             # Interface visuelle BDD

# Développement
npm run dev                   # Lance le serveur dev (localhost:3000)

# Qualité code
npm run lint                  # ESLint
npm run type-check            # TypeScript check
npm run format                # Prettier

# Production
npm run build                 # Build Next.js
npm run start                 # Lance en mode production
```

### Tests automatisés & couverture certificats

- **Vitest (env Node)**
  - `src/lib/__tests__/review.test.ts`
  - `src/lib/__tests__/certificate-verify-api.test.ts`
  - `src/lib/__tests__/certificate-download-api.test.ts`
  - `src/app/verify/[code]/page.test.tsx`
- **Commandes**
  - `npm run test`
  - `npm run lint` / `npm run type-check`

---

## 16. Conventions de code

### Nommage

```
Fichiers composants  : PascalCase.tsx       (ModuleCard.tsx)
Fichiers utilitaires : kebab-case.ts        (gpa-calculator.ts)
Fichiers hooks       : use-kebab-case.ts    (use-module-progress.ts)
Variables/fonctions  : camelCase            (calculateGpa)
Types/Interfaces     : PascalCase           (ModuleProgress)
Constantes           : UPPER_SNAKE_CASE     (MAX_ATTEMPTS)
Routes API tRPC      : camelCase            (getBySlug, createModule)
```

### Structure d'un composant

```typescript
// 1. Imports (externes d'abord, internes ensuite)
import { useState } from "react"
import { api } from "~/lib/api"
import { ModuleCard } from "~/components/module/ModuleCard"

// 2. Types locaux
interface Props {
  moduleCode: string
  onComplete: () => void
}

// 3. Composant
export function ModulePage({ moduleCode, onComplete }: Props) {
  // 4. Hooks
  const [isLoading, setIsLoading] = useState(false)
  const { data } = api.module.getByCode.useQuery({ code: moduleCode })

  // 5. Handlers
  const handleSubmit = async () => { ... }

  // 6. Render
  return ( ... )
}
```

---

## 17. Déploiement (quand on est prêt)

### Développement local
```
Next.js dev server : localhost:3000
PostgreSQL local   : localhost:5432
Redis local        : localhost:6379
```

### Staging / Production
```
Hébergement app    : Vercel (idéal Next.js, CI/CD natif)
Base de données    : Supabase ou Neon (PostgreSQL managé)
Redis              : Upstash (serverless Redis)
Fichiers           : Uploadthing + Cloudflare R2
Emails             : Resend
Monitoring         : Vercel Analytics + Sentry
```

---

## 18. Roadmap technique

### Sprint 1 (Semaine 1-2) — Fondations
- [ ] Init projet Next.js + config complète
- [ ] Schema Prisma + migration + seed
- [ ] NextAuth (email + Google)
- [ ] Layout global + Design System (couleurs, typo, composants base)

### Sprint 2 (Semaine 3-4) — Pages publiques
- [ ] Page d'accueil (catalogue domaines par secteur)
- [ ] Page parcours (type A/B/C, détail, CTA)
- [ ] Onboarding (test d'entrée + positionnement)

### Sprint 3 (Semaine 5-6) — Dashboard apprenant
- [ ] Dashboard (GPA, module en cours, promo)
- [ ] Page module (PDF viewer, exercices, examen)
- [ ] Système de progression + déblocage

### Sprint 4 (Semaine 7-8) — Moulinette & Reviews
- [ ] Service de correction automatique
- [ ] Feedback temps réel (WebSocket)
- [ ] IA Review (questions générées)
- [ ] Review humaine (interface reviewer)

### Sprint 5 (Semaine 9-10) — Communauté & Certificats
- [ ] Forum de promo
- [ ] Classement + événements
- [ ] Génération certificat (Puppeteer)
- [ ] Profil public vérifiable

### Sprint 6 (Semaine 11-12) — Admin & IA
- [ ] Back-office admin complet
- [ ] Génération IA de modules (GPT-4o + template)
- [ ] Génération PDF (Puppeteer)
- [ ] Paiements (Stripe)

---

*Document technique vivant — mis à jour à chaque sprint.*

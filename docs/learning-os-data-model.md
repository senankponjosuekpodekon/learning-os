# Learning OS — Modèle de Données

> Schéma complet des entités et leurs relations
> Stack : PostgreSQL + Prisma ORM

---

## Vue macro — toutes les entités

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│    User     │     │   Domain    │     │    Track    │
│  (Apprenant │     │  (Domaine)  │     │  (Parcours) │
│  /Admin/    │     └──────┬──────┘     └──────┬──────┘
│  Reviewer)  │            │                   │
└──────┬──────┘            └─────────┬─────────┘
       │                             │
       │                         ┌───▼─────┐
       │                         │  Level  │
       │                         └───┬─────┘
       │                             │
       │                         ┌───▼─────┐
       ├────────────────────────►│ Module  │
       │                         └───┬─────┘
       │                    ┌────────┼────────┐
       │                ┌───▼──┐ ┌───▼──┐ ┌───▼──┐
       │                │Cours │ │Examen│ │Exerc.│
       │                └──────┘ └───┬──┘ └──────┘
       │                             │
       ├──────────────►  Enrollment  │
       │               (Inscription) │
       │                    │        │
       │                    ▼        ▼
       │               Progress  Submission
       │               (Suivi)   (Rendu)
       │                    │
       │                    ▼
       │                  GPA
       │
       ├──────────────►  Promo
       │               (Cohorte)
       │                    │
       │               ┌────┴────┐
       │            Forum    Event
       │           (Forum)  (Evénement)
       │               │
       │           ForumPost
       │
       └──────────────►  Certificate
                        (Certificat)
```

---

## Les entités détaillées

---

### 1. User — Utilisateur

```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  passwordHash  String
  firstName     String
  lastName      String
  avatarUrl     String?
  role          UserRole  @default(LEARNER)
  country       String?
  city          String?
  timezone      String    @default("Europe/Paris")
  isActive      Boolean   @default(true)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  // Relations
  enrollments     Enrollment[]
  submissions     Submission[]
  reviews         Review[]         // Si role = REVIEWER
  forumPosts      ForumPost[]
  promoMemberships PromoMember[]
  certificates    Certificate[]
  tickets         SupportTicket[]
  reviewsGiven    Review[]         @relation("ReviewerRelation")
  entryTestResult EntryTestResult?

  @@map("users")
}

enum UserRole {
  LEARNER     // Apprenant standard
  REVIEWER    // Reviewer humain (intervient aux jalons)
  PEDAGOGUE   // Pédagogue référent (répond aux tickets)
  ADMIN       // Admin plateforme (gère les contenus)
  SUPER_ADMIN // Accès total
}
```

---

### 2. Domain — Domaine métier

```prisma
model Domain {
  id          String       @id @default(cuid())
  name        String       @unique   // "Développement Web", "Automates Industriels"
  slug        String       @unique   // "dev-web", "automates-industriels"
  description String
  iconUrl     String?
  sector      DomainSector @default(DIGITAL)
  trend       DomainTrend  @default(GROWING)
  isActive    Boolean      @default(true)
  createdAt   DateTime     @default(now())

  // Relations
  tracks       Track[]
  marketSkills MarketSkill[]

  @@map("domains")
}

enum DomainSector {
  DIGITAL      // Tech, Marketing, Design
  INDUSTRY     // Automates, Robotique, Maintenance
  AERONAUTICS  // Aéronautique, Défense
  ENERGY       // Solaire, Éolien, Hydrogène
  HEALTH       // Santé, Télémédecine
  CONSTRUCTION // BTP, BIM
  LOGISTICS    // Supply Chain, Entrepôts
  FINANCE      // Comptabilité, Data Finance
  OTHER
}

enum DomainTrend {
  GROWING   // En croissance
  STABLE    // Stable
  DECLINING // En déclin
}
```

---

### 3. Track — Parcours

```prisma
model Track {
  id               String   @id @default(cuid())
  domainId         String
  name             String               // "Développeur Web Full Stack"
  slug             String   @unique     // "dev-web-full-stack"
  description      String
  targetJob        String               // Métier visé à la fin
  estimatedMonths  Int                  // Durée estimée en mois
  averageSalary    String?              // "35 000 - 45 000 €/an"
  language         Language @default(FR)
  mode             TrackMode            // CLASSIC ou AI_GENERATED
  trackType        TrackType @default(FULL_RECONVERSION)
  minGpaForStage   Float    @default(12.0) // GPA min pour accéder au stage
  minGpaForCert    Float    @default(14.0) // GPA min pour le certificat
  isPublished      Boolean  @default(false)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  // Relations
  domain      Domain       @relation(fields: [domainId], references: [id])
  levels      Level[]
  enrollments Enrollment[]
  promos      Promo[]
  entryTests  EntryTest[]

  @@map("tracks")
}

enum TrackMode {
  CLASSIC       // Contenu uploadé manuellement par l'admin
  AI_GENERATED  // Contenu généré par l'IA
}

enum TrackType {
  FULL_RECONVERSION  // Type A — Débutant total → nouveau métier (9-12 mois)
  SPECIALIZATION     // Type B — Pro → branche spécialisée (3-6 mois)
  UPSKILLING         // Type C — Compétence additionnelle (1-3 mois)
}

enum Language {
  FR
  EN
}
```

---

### 4. Level — Niveau dans le parcours

```prisma
model Level {
  id          String   @id @default(cuid())
  trackId     String
  number      Int                  // 1, 2, 3, 4, 5
  title       String               // "Fondations", "Pratique"...
  description String
  durationMin Int                  // Durée min en jours
  durationMax Int                  // Durée max en jours
  isUnlocked  Boolean  @default(false)
  createdAt   DateTime @default(now())

  // Relations
  track   Track    @relation(fields: [trackId], references: [id])
  modules Module[]

  @@unique([trackId, number])
  @@map("levels")
}
```

---

### 5. Module — Module de formation

```prisma
model Module {
  id              String         @id @default(cuid())
  levelId         String
  code            String         @unique  // "LOS-WEB-101"
  title           String                  // "Introduction à HTML"
  description     String
  moduleLevel     ModuleLevel    @default(BEGINNER)
  durationDays    Int                     // Durée en jours ouvrés
  deliverableType DeliverableType
  gpaWeight       Int            @default(2)  // 1 à 5
  orderIndex      Int                     // Ordre dans le level
  pdfUrl          String?                 // URL du PDF généré
  pdfContent      Json?                   // Contenu structuré (si généré par IA)
  isPublished     Boolean        @default(false)
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt

  // Relations
  level        Level          @relation(fields: [levelId], references: [id])
  prerequisites ModulePrereq[] @relation("ModulePrereqs")
  requiredBy    ModulePrereq[] @relation("RequiredByModules")
  exercises     Exercise[]
  exam          Exam?
  submissions   Submission[]
  progresses    ModuleProgress[]
  reviews       Review[]

  @@map("modules")
}

enum ModuleLevel {
  BEGINNER     // Débutant
  INTERMEDIATE // Intermédiaire
  ADVANCED     // Avancé
}

enum DeliverableType {
  CODE         // Fichiers de code (GitHub)
  REPORT       // Rapport PDF
  PRESENTATION // Présentation slides
  QUIZ         // Quiz auto-généré
  PROJECT      // Projet libre
}
```

---

### 6. ModulePrereq — Prérequis entre modules

```prisma
model ModulePrereq {
  moduleId       String
  prerequisiteId String

  module       Module @relation("ModulePrereqs", fields: [moduleId], references: [id])
  prerequisite Module @relation("RequiredByModules", fields: [prerequisiteId], references: [id])

  @@id([moduleId, prerequisiteId])
  @@map("module_prereqs")
}
```

---

### 7. Exercise — Exercice pratique

```prisma
model Exercise {
  id           String        @id @default(cuid())
  moduleId     String
  title        String
  description  String
  difficulty   ExerciseDiff  // DISCOVERY, APPLICATION, CHALLENGE
  orderIndex   Int
  criteria     Json          // Liste des critères de réussite (checklist)
  deliverable  String        // Description du rendu attendu
  isBlocking   Boolean       @default(true) // Si false = Défi (optionnel)
  createdAt    DateTime      @default(now())

  // Relations
  module Module @relation(fields: [moduleId], references: [id])

  @@map("exercises")
}

enum ExerciseDiff {
  DISCOVERY   // Niveau 1 — Reproduction guidée
  APPLICATION // Niveau 2 — Adaptation
  CHALLENGE   // Niveau 3 — Défi (non bloquant)
}
```

---

### 8. Exam — Examen du module

```prisma
model Exam {
  id              String   @id @default(cuid())
  moduleId        String   @unique
  subject         String               // Énoncé de l'examen
  deadline        String   @default("22:42") // Heure de deadline
  passingScore    Float    @default(12.0)    // Sur 20
  maxAttempts     Int      @default(3)
  gradingCriteria Json     // Scripts de correction et barème
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Relations
  module      Module       @relation(fields: [moduleId], references: [id])
  submissions Submission[]

  @@map("exams")
}
```

---

### 9. Enrollment — Inscription d'un apprenant à un parcours

```prisma
model Enrollment {
  id            String           @id @default(cuid())
  userId        String
  trackId       String
  promoId       String?
  status        EnrollmentStatus @default(ACTIVE)
  startDate     DateTime         @default(now())
  endDate       DateTime?        // Date de fin (stage inclus)
  currentLevel  Int              @default(1)
  createdAt     DateTime         @default(now())
  updatedAt     DateTime         @updatedAt

  // Relations
  user            User             @relation(fields: [userId], references: [id])
  track           Track            @relation(fields: [trackId], references: [id])
  promo           Promo?           @relation(fields: [promoId], references: [id])
  moduleProgresses ModuleProgress[]
  gpa             GPA?
  certificate     Certificate?
  seriousnessScore SeriousnessScore?

  @@unique([userId, trackId])
  @@map("enrollments")
}

enum EnrollmentStatus {
  ACTIVE      // En cours de formation
  PAUSED      // Parcours mis en pause (alerte inactivité)
  STAGE       // En stage
  COMPLETED   // Parcours terminé avec succès
  ABANDONED   // Abandon
  SUSPENDED   // Suspendu (triche détectée)
}
```

---

### 10. ModuleProgress — Progression par module

```prisma
model ModuleProgress {
  id            String         @id @default(cuid())
  enrollmentId  String
  moduleId      String
  status        ProgressStatus @default(LOCKED)
  startedAt     DateTime?
  completedAt   DateTime?
  attempts      Int            @default(0)
  lastScore     Float?         // Dernière note /20
  bestScore     Float?         // Meilleure note /20
  reviewStatus  ReviewStatus   @default(PENDING)
  updatedAt     DateTime       @updatedAt

  // Relations
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id])
  module     Module     @relation(fields: [moduleId], references: [id])

  @@unique([enrollmentId, moduleId])
  @@map("module_progresses")
}

enum ProgressStatus {
  LOCKED      // Prérequis non validés
  UNLOCKED    // Accessible, pas encore commencé
  IN_PROGRESS // En cours
  SUBMITTED   // Soumis, en attente de correction
  VALIDATED   // Validé (score >= seuil)
  FAILED      // Échoué (max tentatives atteint)
}

enum ReviewStatus {
  PENDING     // Pas encore de review
  SCHEDULED   // Review planifiée
  PASSED      // Review réussie
  FAILED      // Review échouée
  NOT_REQUIRED // Pas de review pour ce module
}
```

---

### 11. Submission — Soumission de l'apprenant

```prisma
model Submission {
  id           String           @id @default(cuid())
  userId       String
  moduleId     String
  examId       String?
  content      String?          // URL GitHub ou contenu texte
  fileUrl      String?          // URL du fichier uploadé
  submittedAt  DateTime         @default(now())
  isLate       Boolean          @default(false)
  score        Float?           // Note attribuée /20
  feedback     Json?            // Feedback détaillé par script
  status       SubmissionStatus @default(PENDING)
  attempt      Int              @default(1)
  correctedAt  DateTime?

  // Relations
  user   User   @relation(fields: [userId], references: [id])
  module Module @relation(fields: [moduleId], references: [id])
  exam   Exam?  @relation(fields: [examId], references: [id])

  @@map("submissions")
}

enum SubmissionStatus {
  PENDING    // En attente de correction
  CORRECTING // Correction en cours
  PASSED     // Validé
  FAILED     // Échoué
  LATE       // Soumis après deadline (malus appliqué)
  MISSING    // Pas soumis (0)
}
```

---

### 12. GPA — Moyenne générale de l'apprenant

```prisma
model GPA {
  id            String   @id @default(cuid())
  enrollmentId  String   @unique
  currentGpa    Float    @default(0.0)   // Sur 20
  totalModules  Int      @default(0)
  passedModules Int      @default(0)
  failedModules Int      @default(0)
  updatedAt     DateTime @updatedAt

  // Relations
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id])

  @@map("gpas")
}
```

---

### 13. SeriousnessScore — Score de sérieux

```prisma
model SeriousnessScore {
  id                  String   @id @default(cuid())
  enrollmentId        String   @unique
  score               Float    @default(100.0) // Sur 100
  regularityScore     Float    @default(100.0) // Régularité connexions (20%)
  punctualityScore    Float    @default(100.0) // Délais respectés (25%)
  qualityScore        Float    @default(100.0) // Qualité livrables (35%)
  participationScore  Float    @default(100.0) // Participation reviews (20%)
  lastCalculatedAt    DateTime @default(now())
  updatedAt           DateTime @updatedAt

  // Relations
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id])

  @@map("seriousness_scores")
}
```

---

### 14. Review — Code Review / Knowledge Review

```prisma
model Review {
  id           String       @id @default(cuid())
  moduleId     String
  learnerId    String
  reviewerId   String
  type         ReviewType
  scheduledAt  DateTime?
  conductedAt  DateTime?
  duration     Int?         // Durée en minutes
  score        Float?       // Note de la review /20
  notes        String?      // Notes du reviewer
  questions    Json?        // Questions posées
  answers      Json?        // Réponses de l'apprenant
  status       ReviewStatus @default(PENDING)
  createdAt    DateTime     @default(now())

  // Relations
  module   Module @relation(fields: [moduleId], references: [id])
  learner  User   @relation(fields: [learnerId], references: [id])
  reviewer User   @relation("ReviewerRelation", fields: [reviewerId], references: [id])

  @@map("reviews")
}

enum ReviewType {
  AI_REVIEW    // Review automatique par l'IA
  HUMAN_REVIEW // Review par un reviewer humain
}
```

---

### 15. EntryTest — Test d'entrée

```prisma
model EntryTest {
  id        String   @id @default(cuid())
  trackId   String
  questions Json     // Questions du test
  duration  Int      // Durée en minutes
  createdAt DateTime @default(now())

  // Relations
  track   Track             @relation(fields: [trackId], references: [id])
  results EntryTestResult[]

  @@map("entry_tests")
}

model EntryTestResult {
  id             String      @id @default(cuid())
  userId         String      @unique
  entryTestId    String
  score          Float
  level          ModuleLevel // Positionnement résultant
  completedAt    DateTime    @default(now())

  // Relations
  user      User      @relation(fields: [userId], references: [id])
  entryTest EntryTest @relation(fields: [entryTestId], references: [id])

  @@map("entry_test_results")
}
```

---

### 16. Certificate — Certificat

```prisma
model Certificate {
  id             String   @id @default(cuid())
  enrollmentId   String   @unique
  userId         String
  trackId        String
  finalGpa       Float
  seriousnessScore Float
  skills         Json     // Liste des compétences acquises
  issuedAt       DateTime @default(now())
  certificateUrl String   // URL du PDF du certificat
  verificationCode String @unique @default(cuid()) // Code de vérification public
  partnerCompany String?  // Entreprise de stage (si applicable)

  // Relations
  enrollment Enrollment @relation(fields: [enrollmentId], references: [id])
  user       User       @relation(fields: [userId], references: [id])

  @@map("certificates")
}
```

---

### 17. Promo — Cohorte mensuelle

```prisma
model Promo {
  id          String   @id @default(cuid())
  trackId     String
  name        String   // "Promo Dev Web — Juillet 2025"
  startDate   DateTime
  endDate     DateTime?
  maxSize     Int      @default(40)
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())

  // Relations
  track       Track         @relation(fields: [trackId], references: [id])
  members     PromoMember[]
  enrollments Enrollment[]
  forumPosts  ForumPost[]
  events      PromoEvent[]

  @@map("promos")
}

model PromoMember {
  id        String          @id @default(cuid())
  promoId   String
  userId    String
  role      PromoMemberRole @default(MEMBER)
  joinedAt  DateTime        @default(now())

  promo Promo @relation(fields: [promoId], references: [id])
  user  User  @relation(fields: [userId], references: [id])

  @@unique([promoId, userId])
  @@map("promo_members")
}

enum PromoMemberRole {
  MEMBER    // Membre standard
  LEADER    // Chef de promo (élu)
  MENTOR    // Mentor junior (Level 3+)
}
```

---

### 18. ForumPost — Post du forum de promo

```prisma
model ForumPost {
  id          String       @id @default(cuid())
  promoId     String
  authorId    String
  moduleId    String?      // Si lié à un module spécifique
  category    ForumCategory
  title       String
  content     String
  isPinned    Boolean      @default(false)
  isFlagged   Boolean      @default(false) // Flaggé par l'IA (contenu suspect)
  isDeleted   Boolean      @default(false)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  // Relations
  promo   Promo       @relation(fields: [promoId], references: [id])
  author  User        @relation(fields: [authorId], references: [id])
  replies ForumReply[]

  @@map("forum_posts")
}

model ForumReply {
  id        String   @id @default(cuid())
  postId    String
  authorId  String
  content   String
  isFlagged Boolean  @default(false)
  createdAt DateTime @default(now())

  post ForumPost @relation(fields: [postId], references: [id])

  @@map("forum_replies")
}

enum ForumCategory {
  ANNOUNCEMENT  // Annonces admin
  GENERAL       // Discussion générale
  HELP          // Aide sur un module
  CELEBRATION   // Victoires et célébrations
  OFFTOPIC      // Hors-sujet / vie de promo
}
```

---

### 19. PromoEvent — Événements de la promo

```prisma
model PromoEvent {
  id          String      @id @default(cuid())
  promoId     String
  title       String
  type        EventType
  description String?
  scheduledAt DateTime
  durationMin Int?        // Durée en minutes
  meetingUrl  String?     // Lien visio
  isRecurring Boolean     @default(false)
  createdAt   DateTime    @default(now())

  // Relations
  promo Promo @relation(fields: [promoId], references: [id])

  @@map("promo_events")
}

enum EventType {
  FRIDAY_WRAP   // Weekly wrap du vendredi
  DEMO_DAY      // Demo day mensuel
  HACKATHON     // Hackathon week-end
  MEETUP        // Meetup trimestriel
  COMPANY_VISIT // Visite d'entreprise
}
```

---

### 20. SupportTicket — Ticket pédagogue

```prisma
model SupportTicket {
  id           String       @id @default(cuid())
  userId       String
  moduleId     String
  question     String
  alreadyTried String       // Ce que l'apprenant a déjà essayé
  status       TicketStatus @default(OPEN)
  response     String?
  responderId  String?
  createdAt    DateTime     @default(now())
  respondedAt  DateTime?

  // Relations
  user User @relation(fields: [userId], references: [id])

  @@map("support_tickets")
}

enum TicketStatus {
  OPEN      // En attente de réponse
  ANSWERED  // Répondu
  CLOSED    // Fermé par l'apprenant
}
```

---

## Résumé des relations clés

```
User ──────────────── Enrollment (1 user, N enrollments)
Enrollment ─────────── Track (N enrollments, 1 track)
Enrollment ─────────── Promo (N enrollments, 1 promo)
Enrollment ─────────── GPA (1 enrollment, 1 GPA)
Enrollment ─────────── SeriousnessScore (1:1)
Enrollment ─────────── Certificate (1:1 quand validé)

Track ──────────────── Level (1 track, N levels)
Level ──────────────── Module (1 level, N modules)
Module ─────────────── Exercise (1 module, N exercises)
Module ─────────────── Exam (1 module, 1 exam)
Module ─────────────── ModulePrereq (N:N avec lui-même)

Module ─────────────── Submission (1 module, N submissions)
Module ─────────────── Review (1 module, N reviews)
Module ─────────────── ModuleProgress (1 module, N progresses)

Promo ──────────────── PromoMember (1 promo, N members)
Promo ──────────────── ForumPost (1 promo, N posts)
Promo ──────────────── PromoEvent (1 promo, N events)
```

---

### 21. MarketSkill — Veille compétences marché

```prisma
model MarketSkill {
  id          String      @id @default(cuid())
  domainId    String
  name        String      // "TIA Portal", "React", "PART 66"
  horizon     SkillHorizon
  demandScore Int         @default(50) // 0-100, score de demande marché
  avgSalary   String?     // Salaire moyen avec cette compétence
  sources     Json?       // Sources analysées (offres emploi, rapports...)
  isActive    Boolean     @default(true)
  updatedAt   DateTime    @updatedAt
  createdAt   DateTime    @default(now())

  // Relations
  domain Domain @relation(fields: [domainId], references: [id])

  @@map("market_skills")
}

enum SkillHorizon {
  NOW          // Compétence demandée maintenant
  MONTHS_3_6   // Compétence émergente (3-6 mois)
  YEARS_1_2    // Compétence future (1-2 ans)
  DECLINING    // Compétence en déclin
}
```

---

## Index des performances critiques

```sql
-- Recherches fréquentes à optimiser
CREATE INDEX idx_enrollment_user_track ON enrollments(user_id, track_id);
CREATE INDEX idx_module_progress_enrollment ON module_progresses(enrollment_id);
CREATE INDEX idx_submission_user_module ON submissions(user_id, module_id);
CREATE INDEX idx_forum_posts_promo ON forum_posts(promo_id, created_at);
CREATE INDEX idx_gpa_enrollment ON gpas(enrollment_id);
```

---

*Modèle vivant — à faire évoluer selon les retours du développement.*

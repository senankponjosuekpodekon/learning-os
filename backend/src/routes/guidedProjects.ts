import { Router, type Request, type Response } from "express"
import { z } from "zod"
import { Prisma } from "@prisma/client"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { lintGuidedProject } from "../lib/project-lint"
import { generateGuidedProjectDraft } from "../lib/project-generator"
import { createGenerationJob, registerJobRunner } from "../lib/generation-jobs"
import { runStepCheck, runFileAssert, runAiReview, stepHasCheck, type WorkspaceFile } from "../lib/step-check"
import { hitRateLimit } from "../lib/rate-limit"
import { logger } from "../lib/logger"

const adminRouter = Router()
const learnerRouter = Router()

adminRouter.use(authMiddleware)
learnerRouter.use(authMiddleware)

const STAFF_ROLES = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

function isStaff(role?: string) {
  return !!role && STAFF_ROLES.includes(role)
}

// ─── Schemas ─────────────────────────────────────────────────────────────────

const stepSchema = z.object({
  id: z.string().optional(), // round-trip éditeur : identité stable, la progression survit aux réordonnancements
  order: z.number().int().min(1),
  title: z.string().min(1),
  why: z.string().default(""),
  instructions: z.string().min(1),
  expectedResult: z.string().default(""),
  // nullish : l'API renvoie null pour les champs absents — l'éditeur doit pouvoir
  // re-poster la réponse telle quelle sans se prendre un 400.
  hint: z.string().nullish(),
  solution: z.string().nullish(),
  checkType: z.enum(["COMMAND", "FILE_ASSERT", "AI_REVIEW"]).optional(),
  checkCommand: z.string().nullish(),
  checkFiles: z.record(z.string(), z.string()).nullish(),
  checkConfig: z.record(z.string(), z.unknown()).nullish(),
  checkTimeoutMs: z.number().int().min(1000).max(120000).optional(),
  isExercise: z.boolean().default(false),
})

const projectSchema = z.object({
  // nullish : null explicite = effacement à l'update (omission = ne pas toucher)
  moduleId: z.string().nullish(),
  code: z.string().min(2).max(40),
  title: z.string().min(1).max(120),
  promise: z.string().min(1),
  previewDescription: z.string().nullish(),
  estimatedMinutes: z.number().int().min(5).max(240),
  runtime: z.enum(["WEBCONTAINER", "JUPYTERLITE", "CONTAINER", "NONE"]).optional(),
  starterFiles: z.record(z.string(), z.string()).nullish(),
  environmentNotes: z.string().nullish(),
  nextProjectId: z.string().nullish(),
  steps: z.array(stepSchema).min(1),
})

// ─── Staff : CRUD + lint + publication ───────────────────────────────────────

adminRouter.get("/projects", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const projects = await db.guidedProject.findMany({
    orderBy: { updatedAt: "desc" },
    include: { steps: { orderBy: { order: "asc" }, select: { id: true, order: true, title: true, isExercise: true, checkCommand: true } } },
  })
  res.json({ projects })
})

adminRouter.post("/projects", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const parsed = projectSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: "Données invalides.", details: parsed.error.issues })
    return
  }
  const { steps, ...data } = parsed.data
  {
    const orders = steps.map((st) => st.order)
    const ids = steps.map((st) => st.id).filter(Boolean)
    if (new Set(orders).size !== orders.length || new Set(ids).size !== ids.length) {
      res.status(400).json({ error: "Ordres ou ids d'étapes dupliqués — chaque étape doit être unique." })
      return
    }
  }

  const lintIssues = lintGuidedProject({ ...data, steps })
  // À la création, un null explicite vaut omission — on retire ces clés.
  const nullsToUndefined = Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== null)
  ) as Omit<typeof data, "moduleId" | "previewDescription" | "environmentNotes" | "nextProjectId" | "starterFiles"> & {
    moduleId?: string
    previewDescription?: string
    environmentNotes?: string
    nextProjectId?: string
    starterFiles?: Record<string, string>
  }
  let project
  try {
    project = await db.guidedProject.create({
    data: {
      ...nullsToUndefined,
      runtime: data.runtime ?? "WEBCONTAINER",
      createdById: req.user!.userId,
      status: "DRAFT",
      steps: {
        create: steps.map(({ id: _id, ...step }) => ({
          ...step,
          hint: step.hint ?? null,
          solution: step.solution ?? null,
          checkType: step.checkType ?? "COMMAND",
          checkCommand: step.checkCommand?.trim() || null,
          checkFiles: step.checkFiles ?? undefined,
          checkConfig: (step.checkConfig ?? undefined) as Prisma.InputJsonValue | undefined,
        })),
      },
    },
    include: { steps: { orderBy: { order: "asc" } } },
  })
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
      res.status(409).json({ error: "Ce code de projet est déjà utilisé." })
      return
    }
    throw err
  }
  res.status(201).json({ project, lintIssues })
})

adminRouter.get("/projects/:id", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const project = await db.guidedProject.findUnique({
    where: { id: req.params.id },
    include: { steps: { orderBy: { order: "asc" } } },
  })
  if (!project) {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  res.json({ project })
})

adminRouter.put("/projects/:id", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const parsed = projectSchema.partial({ steps: true }).safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: "Données invalides.", details: parsed.error.issues })
    return
  }
  const existing = await db.guidedProject.findUnique({ where: { id: req.params.id }, include: { steps: true } })
  if (!existing) {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  const { steps, ...data } = parsed.data
  if (steps) {
    const orders = steps.map((st) => st.order)
    const ids = steps.map((st) => st.id).filter(Boolean)
    if (new Set(orders).size !== orders.length || new Set(ids).size !== ids.length) {
      res.status(400).json({ error: "Ordres ou ids d'étapes dupliqués — chaque étape doit être unique." })
      return
    }
  }

  const updated = await db.$transaction(async (tx) => {
    if (steps) {
      // Mise à jour différentielle par identité stable (id round-trippé par l'éditeur) :
      // supprimer/recréer cascaderait sur la progression des apprenants même pour les
      // étapes inchangées, et matcher par position attribuerait les validations aux
      // mauvaises étapes en cas de réordonnancement.
      const existingSteps = await tx.projectStep.findMany({ where: { projectId: existing.id } })
      const byId = new Map(existingSteps.map((s) => [s.id, s]))
      const claimed = new Set<string>()
      const toNullable = (step: (typeof steps)[number]) => ({
        order: step.order,
        title: step.title,
        why: step.why,
        instructions: step.instructions,
        expectedResult: step.expectedResult,
        hint: step.hint ?? null,
        solution: step.solution ?? null,
        checkType: step.checkType ?? "COMMAND",
        checkCommand: step.checkCommand?.trim() || null,
        // null explicite = effacer les tests cachés ; undefined = ne pas y toucher
        checkFiles: step.checkFiles === null ? Prisma.DbNull : (step.checkFiles ?? undefined),
        checkConfig: step.checkConfig === null ? Prisma.DbNull : ((step.checkConfig ?? undefined) as Prisma.InputJsonValue | undefined),
        checkTimeoutMs: step.checkTimeoutMs ?? 30000,
        isExercise: step.isExercise,
      })
      type PendingWrite = { rowId: string; data: ReturnType<typeof toNullable> }
      const updates: PendingWrite[] = []
      const creates: Array<ReturnType<typeof toNullable>> = []

      // Passe 1 : les matchs par id ont priorité — sinon une nouvelle étape insérée
      // à une position libérée volerait la ligne d'une étape déplacée par id.
      const byOrderPool = new Map(existingSteps.map((s) => [s.order, s]))
      for (const step of steps) {
        const match = step.id ? byId.get(step.id) : undefined
        if (match && !claimed.has(match.id)) {
          claimed.add(match.id)
          byOrderPool.delete(match.order)
          updates.push({ rowId: match.id, data: toNullable(step) })
        }
      }
      // Passe 2 : les étapes sans id reprennent une ligne libre à leur position, sinon création.
      for (const step of steps) {
        if (step.id && byId.get(step.id) && claimed.has(step.id)) continue
        const free = byOrderPool.get(step.order)
        if (free && !claimed.has(free.id)) {
          claimed.add(free.id)
          byOrderPool.delete(free.order)
          updates.push({ rowId: free.id, data: toNullable(step) })
        } else if (!(step.id && claimed.has(step.id))) {
          creates.push(toNullable(step))
        }
      }

      // Les swaps violent l'index unique (projectId, order) si appliqués en une passe :
      // on parque d'abord les lignes sur des ordres négatifs temporaires, puis on écrit.
      for (const [i, u] of updates.entries()) {
        await tx.projectStep.update({ where: { id: u.rowId }, data: { order: -(i + 1) } })
      }
      // Les lignes obsolètes doivent être supprimées AVANT les écritures finales :
      // elles occupent encore leurs ordres positifs pendant le parking négatif.
      for (const stale of existingSteps.filter((s) => !claimed.has(s.id))) {
        await tx.projectStep.delete({ where: { id: stale.id } })
      }
      for (const u of updates) {
        await tx.projectStep.update({ where: { id: u.rowId }, data: u.data })
      }
      for (const data of creates) {
        await tx.projectStep.create({ data: { ...data, projectId: existing.id } })
      }
    }
    // null explicite = effacement du champ (l'éditeur vide une métadonnée) ;
    // pour le JSON starterFiles, Prisma exige DbNull plutôt que null.
    const dataWithNulls = {
      ...data,
      starterFiles: data.starterFiles === null ? Prisma.DbNull : data.starterFiles,
    }
    return tx.guidedProject.update({
      where: { id: existing.id },
      data: dataWithNulls,
      include: { steps: { orderBy: { order: "asc" } } },
    })
  })

  const lintIssues = lintGuidedProject({
    title: updated.title,
    promise: updated.promise,
    previewDescription: updated.previewDescription,
    estimatedMinutes: updated.estimatedMinutes,
    nextProjectId: updated.nextProjectId,
    steps: updated.steps,
  })
  // Un projet publié ne doit jamais redevenir incomplétable : si l'édition casse
  // le lint, on le dépublie automatiquement plutôt que de laisser les apprenants
  // sur un projet impossible à finir.
  let autoUnpublished = false
  if (updated.status === "PUBLISHED" && lintIssues.length > 0) {
    await db.guidedProject.update({ where: { id: updated.id }, data: { status: "IN_REVIEW" } })
    updated.status = "IN_REVIEW"
    autoUnpublished = true
  }
  res.json({
    project: updated,
    lintIssues,
    ...(autoUnpublished ? { warning: "L'édition ne passe plus le lint éditorial — le projet a été repassé en relecture." } : {}),
  })
})

// Lint à la demande (l'éditeur affiche les problèmes avant publication)
adminRouter.post("/projects/:id/lint", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const project = await db.guidedProject.findUnique({
    where: { id: req.params.id },
    include: { steps: { orderBy: { order: "asc" } } },
  })
  if (!project) {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  // Body optionnel : un payload candidat à linter SANS le persister — sinon le
  // bouton « lint » de l'éditeur devrait sauvegarder (et donc supprimer des
  // étapes en cascade) avant même de montrer les problèmes.
  const candidate = projectSchema.partial({ steps: true }).safeParse(req.body?.project)
  // Payload candidat présent mais invalide : il faut le dire — sinon l'éditeur
  // croirait lire le lint de SON brouillon alors qu'on a linté l'état sauvegardé.
  if (req.body?.project && typeof req.body.project === "object" && Object.keys(req.body.project).length > 0 && !candidate.success) {
    res.status(400).json({ error: "Brouillon invalide — lint impossible.", details: candidate.error.issues })
    return
  }
  if (candidate.success && Object.keys(req.body?.project ?? {}).length > 0) {
    const { steps, ...meta } = candidate.data
    res.json({
      issues: lintGuidedProject({
        title: meta.title ?? project.title,
        promise: meta.promise ?? project.promise,
        previewDescription: meta.previewDescription === undefined ? project.previewDescription : meta.previewDescription,
        estimatedMinutes: meta.estimatedMinutes ?? project.estimatedMinutes,
        nextProjectId: meta.nextProjectId === undefined ? project.nextProjectId : meta.nextProjectId,
        steps: (steps ?? project.steps).map((s, i) => ({
          order: s.order ?? i + 1,
          title: s.title,
          why: s.why ?? "",
          instructions: s.instructions,
          expectedResult: s.expectedResult ?? "",
          solution: s.solution,
          checkCommand: s.checkCommand,
          isExercise: s.isExercise ?? false,
        })),
      }),
    })
    return
  }
  res.json({ issues: lintGuidedProject(project) })
})

// Publication refusée si le lint trouve des problèmes — l'éditeur ne peut pas
// produire un mauvais lab. Transition vers IN_REVIEW libre, PUBLISHED gateé.
adminRouter.post("/projects/:id/publish", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const project = await db.guidedProject.findUnique({
    where: { id: req.params.id },
    include: { steps: { orderBy: { order: "asc" } } },
  })
  if (!project) {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  const issues = lintGuidedProject(project)
  if (issues.length > 0) {
    res.status(422).json({ error: "Publication refusée : le projet ne passe pas le lint éditorial.", issues })
    return
  }
  const updated = await db.guidedProject.update({ where: { id: project.id }, data: { status: "PUBLISHED" } })
  res.json({ project: updated })
})

adminRouter.post("/projects/:id/status", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  const status = z.enum(["DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED"]).safeParse(req.body?.status)
  if (!status.success) {
    res.status(400).json({ error: "Statut invalide." })
    return
  }
  if (status.data === "PUBLISHED") {
    res.status(409).json({ error: "Utilisez /publish — la publication exige le lint éditorial." })
    return
  }
  const updated = await db.guidedProject.update({ where: { id: req.params.id }, data: { status: status.data } })
  res.json({ project: updated })
})


// ─── Génération IA de guided projects (drafts à relire dans l'éditeur) ────────

const generateSchema = z.object({
  moduleId: z.string().min(1),
})

adminRouter.post("/projects/generate", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Accès réservé à l'équipe pédagogique." })
    return
  }
  const parsed = generateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: "moduleId requis." })
    return
  }
  // Génération asynchrone : un guided project complet = un appel LLM long (30-90s),
  // le client poll le job comme pour les modules/tracks.
  const job = await createGenerationJob("guided-project", { ...parsed.data, userId: req.user!.userId }, req.user!.userId)
  res.status(202).json({ jobId: job.id, status: job.status })
})

// Statut du job côté staff — la route /api/admin/generate/jobs/:id est derrière
// le gate ADMIN/SUPER_ADMIN de admin.ts, les PEDAGOGUE en sont exclus (403).
adminRouter.get("/projects/generate/jobs/:id", async (req, res) => {
  if (!isStaff(req.user?.role)) {
    res.status(403).json({ error: "Accès réservé à l'équipe pédagogique." })
    return
  }
  const job = await db.generationJob.findUnique({ where: { id: req.params.id } })
  if (!job || job.type !== "guided-project" || job.createdById !== req.user!.userId) {
    res.status(404).json({ error: "Job introuvable." })
    return
  }
  res.json({ id: job.id, type: job.type, status: job.status, result: job.result, error: job.error })
})

async function executeProjectGeneration(input: Record<string, unknown>): Promise<unknown> {
  const moduleId = input.moduleId as string
  const userId = input.userId as string
  const mod = await db.module.findUnique({
    where: { id: moduleId },
    include: { skills: true, levelRef: { include: { track: { include: { domain: true } } } } },
  })
  if (!mod) throw new Error("Module introuvable.")
  const track = mod.levelRef?.track
  const { project, lintIssues } = await generateGuidedProjectDraft({
    moduleTitle: mod.title,
    moduleDescription: mod.description,
    skills: mod.skills.map((sk) => sk.name),
    targetJob: track?.targetJob ?? mod.title,
    domain: track?.domain?.name ?? "Général",
  })

  // Unicité du code : suffixe si le slug généré existe déjà.
  let code = project.code
  for (let attempt = 1; await db.guidedProject.findUnique({ where: { code } }); attempt++) {
    // La base est tronquée AVANT le suffixe — sinon un code de 40 chars avale
    // le suffixe et la boucle interroge indéfiniment le même slug occupé.
    const suffix = `-${attempt}`
    code = `${project.code.slice(0, 40 - suffix.length)}${suffix}`
  }

  const created = await db.guidedProject.create({
    data: {
      moduleId: mod.id,
      code,
      title: project.title,
      promise: project.promise,
      previewDescription: project.previewDescription,
      estimatedMinutes: project.estimatedMinutes,
      // Les projets avec des checks COMMAND (Node exécutable) gagnent le runtime
      // navigateur — itération instantanée pour l'apprenant, la preuve reste serveur.
      runtime: project.steps.some((s) => s.checkType === "COMMAND") ? "WEBCONTAINER" : "NONE",
      status: "DRAFT", // jamais publié sans relecture humaine — le lint guide, l'humain décide
      environmentNotes: project.environmentNotes ?? null,
      starterFiles: (project.starterFiles ?? undefined) as Prisma.InputJsonValue | undefined,
      createdById: userId,
      steps: {
        create: project.steps.map((s) => ({
          order: s.order,
          title: s.title,
          why: s.why,
          instructions: s.instructions,
          expectedResult: s.expectedResult,
          hint: s.hint,
          solution: s.solution,
          checkType: s.checkType,
          checkCommand: s.checkCommand?.trim() || null,
          checkFiles: (s.checkFiles ?? undefined) as Prisma.InputJsonValue | undefined,
          checkConfig: (s.checkConfig ?? undefined) as Prisma.InputJsonValue | undefined,
          isExercise: s.isExercise,
        })),
      },
    },
    include: { steps: { orderBy: { order: "asc" } } },
  })
  logger.info("[PROJECT_GEN] draft created", { projectId: created.id, code, lintIssueCount: lintIssues.length })
  return { success: true, projectId: created.id, code, lintIssues }
}

registerJobRunner("guided-project", executeProjectGeneration)

// ─── Learner : consultation + progression + checks ───────────────────────────

const projectLearnerSelect = {
  id: true, code: true, title: true, promise: true, previewDescription: true,
  estimatedMinutes: true, runtime: true, starterFiles: true, environmentNotes: true, nextProjectId: true,
} as const

// Strippe les solutions/hints côté serveur — jamais envoyés au client avant la validation.
function stripStepSecrets<T extends { hint: string | null; solution: string | null; checkCommand: string | null; checkFiles?: unknown; passed?: boolean }>(step: T, revealed: boolean) {
  return {
    ...step,
    hint: revealed ? step.hint : null,
    solution: null, // la solution n'est jamais envoyée brute : débloquée côté serveur après N tentatives — v1 : jamais
    checkCommand: null, // le test reste caché (anti-copycat)
    checkFiles: null, // les tests cachés ne quittent jamais le serveur
    checkConfig: null, // rubric et critères exacts restent côté serveur
  }
}

learnerRouter.get("/", async (req, res) => {
  const projects = await db.guidedProject.findMany({
    where: { status: "PUBLISHED" },
    select: { ...projectLearnerSelect, steps: { select: { id: true } } },
    orderBy: { createdAt: "asc" },
  })
  res.json({
    projects: projects.map((p) => ({ ...p, starterFiles: undefined, stepCount: p.steps.length, steps: undefined })),
  })
})

learnerRouter.get("/:code", async (req, res) => {
  const project = await db.guidedProject.findUnique({
    where: { code: req.params.code },
    include: { steps: { orderBy: { order: "asc" } } },
  })
  if (!project || (project.status !== "PUBLISHED" && !isStaff(req.user?.role))) {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  const progress = await db.guidedProjectProgress.findUnique({
    where: { userId_projectId: { userId: req.user!.userId, projectId: project.id } },
    include: { steps: true },
  })
  const passedStepIds = new Set(progress?.steps.filter((s) => s.passed).map((s) => s.stepId) ?? [])
  res.json({
    project: {
      ...project,
      steps: project.steps.map((s) => stripStepSecrets(s, passedStepIds.has(s.id))),
    },
    progress: progress ?? null,
    userId: req.user!.userId,
  })
})

learnerRouter.post("/:code/start", async (req, res) => {
  const project = await db.guidedProject.findUnique({ where: { code: req.params.code }, include: { steps: true } })
  if (!project || project.status !== "PUBLISHED") {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  const progress = await db.guidedProjectProgress.upsert({
    where: { userId_projectId: { userId: req.user!.userId, projectId: project.id } },
    create: {
      userId: req.user!.userId,
      projectId: project.id,
      steps: { create: project.steps.map((s) => ({ stepId: s.id })) },
    },
    update: {},
    include: { steps: true },
  })
  res.status(201).json({ progress })
})

const checkSchema = z.object({
  files: z.array(z.object({ path: z.string().min(1).max(500), content: z.string().max(600_000) })).min(1).max(200),
})

// Verrou de concurrence par utilisateur : un check à la fois.
// Sans ça, des requêtes parallèles lancent N conteneurs Docker — les limites
// cpu/mémoire de la moulinette sont par conteneur, pas agrégées.
const checksInFlight = new Set<string>()

learnerRouter.post("/:code/steps/:order/check", async (req, res) => {
  const userId = req.user!.userId
  const limiter = await hitRateLimit({ identifier: `stepcheck:${userId}`, limit: 30, windowMs: 10 * 60_000 })
  if (!limiter.ok) {
    res.status(429).json({ error: "Trop de vérifications — réessaie dans quelques minutes." })
    return
  }
  if (checksInFlight.has(userId)) {
    res.status(409).json({ error: "Une vérification est déjà en cours — attends son résultat." })
    return
  }
  checksInFlight.add(userId)
  try {
    await handleStepCheck(req, res)
  } catch (err) {
    // Express 4 ne capture pas les rejections async — sans ce filet, une erreur
    // inattendue dans le check peut terminer le processus.
    logger.error("[STEP_CHECK]", { error: err instanceof Error ? err.message : String(err) })
    if (!res.headersSent) res.status(500).json({ error: "Erreur interne pendant la vérification." })
  } finally {
    checksInFlight.delete(userId)
  }
})

// Snapshot de preuve : quand un apprenant termine un guided project, ses fichiers
// finaux sont figés dans un Artifact — c'est la pièce que le certificat rend vérifiable
// par un employeur. Un artefact par couple (user, projet), mis à jour si recomplétion.
const ARTIFACT_MAX_TOTAL_BYTES = 200 * 1024

async function snapshotProjectArtifact(params: {
  userId: string
  projectId: string
  projectCode: string
  projectTitle: string
  files: WorkspaceFile[]
}): Promise<boolean> {
  try {
    let total = 0
    const files = []
    for (const f of params.files) {
      const size = Buffer.byteLength(f.content ?? "", "utf8")
      // Un fichier hors budget est sauté — les suivants restent admissibles (sinon
      // un gros fichier en tête jetterait toute la preuve).
      if (total + size > ARTIFACT_MAX_TOTAL_BYTES) continue
      total += size
      files.push({ path: f.path, content: f.content ?? "" })
    }
    if (!files.length) return false
    // trackId figé dans les metadata : le scoping du certificat s'appuie dessus — une
    // réassignation ultérieure du projet à une autre track ne peut pas casser la preuve.
    const project = await db.guidedProject.findUnique({
      where: { id: params.projectId },
      select: { module: { select: { levelRef: { select: { trackId: true } } } } },
    })
    const metadata = {
      projectId: params.projectId,
      projectCode: params.projectCode,
      trackId: project?.module?.levelRef?.trackId ?? null,
      fileCount: files.length,
    }
    const existing = await db.artifact.findFirst({
      where: { userId: params.userId, type: "PROJECT_WORKSPACE", metadata: { path: ["projectId"], equals: params.projectId } },
    })
    if (existing) {
      await db.artifact.update({
        where: { id: existing.id },
        data: { content: JSON.stringify(files), metadata, version: { increment: 1 } },
      })
    } else {
      await db.artifact.create({
        data: {
          userId: params.userId,
          type: "PROJECT_WORKSPACE",
          title: params.projectTitle,
          content: JSON.stringify(files),
          metadata,
        },
      })
    }
    return true
  } catch (err) {
    // La preuve est un plus — elle ne doit jamais faire échouer la validation de l'étape.
    // On RETOURNE l'échec : tant que l'artefact n'existe pas, un check ultérieur retentera.
    logger.warn("[projects] snapshot artifact impossible", { error: err instanceof Error ? err.message : String(err) })
    return false
  }
}

async function handleStepCheck(req: Request, res: Response) {
  const parsed = checkSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: "Workspace invalide." })
    return
  }
  const project = await db.guidedProject.findUnique({ where: { code: req.params.code }, include: { steps: true } })
  if (!project || project.status !== "PUBLISHED") {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  const stepOrder = Number(req.params.order)
  const step = project.steps.find((s) => s.order === stepOrder)
  if (!step) {
    res.status(404).json({ error: "Étape introuvable." })
    return
  }
  if (!stepHasCheck(step)) {
    res.status(409).json({ error: "Cette étape n'a pas de vérification automatique." })
    return
  }
  const progress = await db.guidedProjectProgress.findUnique({
    where: { userId_projectId: { userId: req.user!.userId, projectId: project.id } },
    include: { steps: true },
  })
  if (!progress) {
    res.status(409).json({ error: "Démarrez le projet d'abord (POST /start)." })
    return
  }

  const hiddenFiles = Array.isArray(step.checkFiles)
    ? (step.checkFiles as Array<{ path: string; content: string }>)
    : step.checkFiles && typeof step.checkFiles === "object"
      ? Object.entries(step.checkFiles as Record<string, string>).map(([path, content]) => ({ path, content: String(content) }))
      : []

  const checkConfig = step.checkConfig as { file?: string; rubric?: string; mustContain?: string[]; mustBeJson?: boolean; jsonKeys?: string[]; minScore?: number } | null
  const rawResult =
    step.checkType === "FILE_ASSERT"
      ? runFileAssert(parsed.data.files, {
          file: checkConfig?.file ?? "",
          mustContain: checkConfig?.mustContain,
          mustBeJson: checkConfig?.mustBeJson,
          jsonKeys: checkConfig?.jsonKeys,
        })
      : step.checkType === "AI_REVIEW"
        ? await runAiReview(parsed.data.files, {
            file: checkConfig?.file ?? "",
            rubric: checkConfig?.rubric ?? "",
            minScore: checkConfig?.minScore,
          })
        : await runStepCheck({
            files: parsed.data.files,
            checkCommand: step.checkCommand ?? "",
            checkFiles: hiddenFiles,
            timeoutMs: step.checkTimeoutMs,
          })
  // Anti-exfiltration : si l'étape a des tests cachés, la sortie brute du sandbox
  // n'est jamais renvoyée — du code apprenant exécuté par le check pourrait y
  // copier le contenu des fichiers cachés. L'apprenant garde réussi/échoué.
  const hasHiddenTests = step.checkType === "COMMAND" && hiddenFiles.length > 0
  // Les erreurs de workspace surviennent avant toute exécution de code apprenant :
  // aucun risque d'exfiltration, on garde le diagnostic précis.
  const result = hasHiddenTests && !rawResult.workspaceError
    ? {
        ...rawResult,
        output: rawResult.passed
          ? "Vérification réussie — étape validée."
          : "La vérification automatique a échoué. Compare ton résultat avec le résultat attendu de l'étape, ou déplie l'indice.",
      }
    : rawResult

  // L'étape peut avoir été ajoutée après le démarrage du projet par l'apprenant :
  // on crée la ligne de progression à la volée plutôt que de perdre la validation.
  const existingStepProgress = progress.steps.find((s) => s.stepId === step.id)
  const stepProgress = existingStepProgress
    ?? (await db.projectStepProgress.create({ data: { progressId: progress.id, stepId: step.id } }))
  await db.projectStepProgress.update({
    where: { id: stepProgress.id },
    data: {
      attempts: { increment: 1 },
      passed: stepProgress.passed || result.passed,
      lastOutput: result.output.slice(0, 4000),
      passedAt: result.passed && !stepProgress.passed ? new Date() : stepProgress.passedAt,
    },
  })

  if (result.passed) {
    const allSteps = await db.projectStepProgress.findMany({ where: { progressId: progress.id } })
    const passedIds = new Set(allSteps.filter((s) => s.passed).map((s) => s.stepId))
    const checkedSteps = project.steps.filter((s) => stepHasCheck(s))
    // Complétion = TOUTES les étapes à check du projet actuel sont passées —
    // y compris celles ajoutées après le démarrage et jamais tentées.
    const allPassed = checkedSteps.length > 0 && checkedSteps.every((s) => passedIds.has(s.id))
    const maxOrder = Math.max(...project.steps.map((s) => s.order))
    await db.guidedProjectProgress.update({
      where: { id: progress.id },
      data: {
        currentStepOrder: Math.min(stepOrder + 1, maxOrder),
        ...(allPassed ? { status: "COMPLETED", completedAt: new Date() } : {}),
      },
    })
    // La preuve est figée à la transition vers COMPLETED — un re-check ultérieur ne la
    // remplace pas (les fichiers courants n'ont pas revalidé les autres étapes). MAIS tant
    // qu'aucun artefact n'existe (snapshot échoué à la complétion), un check ultérieur
    // retente : la preuve n'est jamais perdue définitivement.
    const proofExists = await db.artifact.findFirst({
      where: {
        userId: req.user!.userId,
        type: "PROJECT_WORKSPACE",
        metadata: { path: ["projectId"], equals: project.id },
      },
      select: { id: true },
    })
    if (allPassed && (progress.status !== "COMPLETED" || !proofExists)) {
      await snapshotProjectArtifact({
        userId: req.user!.userId,
        projectId: project.id,
        projectCode: project.code,
        projectTitle: project.title,
        files: parsed.data.files,
      })
    }
  }

  res.json({ passed: result.passed, output: result.output, durationMs: result.durationMs })
}

// Reset rapide — le sandbox n'est que des fichiers, la progression repart à zéro.
learnerRouter.post("/:code/reset", async (req, res) => {
  const project = await db.guidedProject.findUnique({ where: { code: req.params.code } })
  if (!project) {
    res.status(404).json({ error: "Projet introuvable." })
    return
  }
  const progress = await db.guidedProjectProgress.findUnique({
    where: { userId_projectId: { userId: req.user!.userId, projectId: project.id } },
  })
  if (progress) {
    await db.$transaction([
      db.projectStepProgress.updateMany({ where: { progressId: progress.id }, data: { passed: false, attempts: 0, lastOutput: null, passedAt: null } }),
      db.guidedProjectProgress.update({ where: { id: progress.id }, data: { status: "IN_PROGRESS", currentStepOrder: 1, completedAt: null } }),
    ])
  }
  res.json({ success: true })
})

export const guidedProjectsAdminRouter = adminRouter
export const guidedProjectsLearnerRouter = learnerRouter

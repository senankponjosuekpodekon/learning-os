import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { llmGenerateJson, jsonSchemaSpec, type LLMProvider, type LLMLang } from "../lib/llm"
import { createGenerationJob, registerJobRunner } from "../lib/generation-jobs"
import { notifyUser } from "../lib/notify-promo"
import {
  generateTrack,
  generateTrackFallback,
  effectiveDurationDays,
  type GeneratedExercise,
  type MarketContext,
  type LearnerContext,
  type TrackGenResult,
} from "../lib/track-generator"

const router = Router()

// Budget max pour la génération IA : *.onrender.com passe par Cloudflare qui coupe
// les réponses en attente >~100 s. Au-delà du budget, on bascule sur le fallback
// structuré au lieu de laisser la connexion mourir (TypeError réseau côté client).
const AI_GENERATE_BUDGET_MS = Number(process.env.AI_GENERATE_BUDGET_MS ?? 90_000)

function withBudget<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label}: budget ${AI_GENERATE_BUDGET_MS}ms dépassé`)),
      AI_GENERATE_BUDGET_MS
    )
    promise.then(
      (value) => { clearTimeout(timer); resolve(value) },
      (err) => { clearTimeout(timer); reject(err) }
    )
  })
}

// Schéma d'un exercice généré (partagé module/track)
const EXERCISE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "description", "order", "difficulty", "isDefi"],
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    order: { type: "number" },
    difficulty: { type: "number" },
    isDefi: { type: "boolean" },
  },
}

const MODULE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "description", "exercises", "skills"],
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    exercises: { type: "array", items: EXERCISE_JSON_SCHEMA },
    skills: { type: "array", items: { type: "string" } },
  },
}

router.use(authMiddleware)

router.use((req, res, next) => {
  if (!req.user || !["ADMIN", "SUPER_ADMIN"].includes(req.user.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  next()
})

// ─── Contextes partagés ───────────────────────────────────────────────────────

// Compétences en demande pour un domaine — aligne la génération sur le marché.
async function loadMarketContext(domainId: string, trend?: string): Promise<MarketContext> {
  const skills = await db.marketSkill.findMany({
    where: { domainId, isActive: true },
    orderBy: { demandScore: "desc" },
    take: 15,
    select: { name: true, demandScore: true, horizon: true },
  })
  return { trend, skills }
}

// Profil learner (onboarding + entry test) — personnalise la génération.
// Utilisé quand un track est généré pour une TrackRequest précise.
async function loadLearnerContext(userId: string): Promise<LearnerContext> {
  const [user, entryTest] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { weeklyHours: true, currentJob: true, onboardingData: true },
    }),
    db.entryTest.findFirst({
      where: { userId, status: "COMPLETED" },
      orderBy: { completedAt: "desc" },
      select: { placementLevel: true },
    }),
  ])
  const onboarding = (user?.onboardingData ?? {}) as Record<string, unknown>
  return {
    level: entryTest?.placementLevel ?? (typeof onboarding.level === "string" ? onboarding.level.toUpperCase() : null),
    weeklyHours: user?.weeklyHours ?? null,
    goal: typeof onboarding.goal === "string" ? onboarding.goal : null,
    stack: typeof onboarding.stack === "string" ? onboarding.stack : null,
    background: user?.currentJob ?? null,
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ModuleData = {
  code: string
  title: string
  description: string
  exercises: GeneratedExercise[]
  skills: string[]
}

// ─── Module generation ────────────────────────────────────────────────────────

const moduleGenerateSchema = z.object({
  levelId: z.string().min(1),
  topic: z.string().min(1),
  level: z.string().optional(),
  durationDays: z.number().optional(),
  provider: z.string().optional(),
  lang: z.enum(["FR", "EN"]).optional(),
})

// Génération asynchrone : la requête crée un job et répond immédiatement (202),
// le client poll GET /api/admin/generate/jobs/:id. Élimine le timeout ~100s Cloudflare.
router.post("/modules/generate", async (req, res) => {
  const parsed = moduleGenerateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: "levelId et topic requis." })
    return
  }
  const job = await createGenerationJob("module", { ...parsed.data, userId: req.user!.userId }, req.user!.userId)
  res.status(202).json({ jobId: job.id, status: job.status })
})

// Statut d'un job de génération (polling client, 2-3s).
router.get("/generate/jobs/:id", async (req, res) => {
  const job = await db.generationJob.findUnique({ where: { id: req.params.id } })
  if (!job || job.createdById !== req.user!.userId) {
    res.status(404).json({ error: "Job introuvable." })
    return
  }
  res.json({ id: job.id, type: job.type, status: job.status, result: job.result, error: job.error })
})

async function executeModuleGeneration(input: Record<string, unknown>): Promise<unknown> {
  const { levelId, topic, level = "BEGINNER", durationDays = 3 } = input as {
    levelId: string; topic: string; level?: string; durationDays?: number
    provider?: string; lang?: "FR" | "EN"; userId?: string
  }

  const levelRef = await db.level.findUnique({
    where: { id: levelId },
    include: { track: { include: { domain: true } } },
  })
  if (!levelRef) throw new Error("Niveau introuvable.")

  const domain = levelRef.track.domain.name
  const prefix = domain.replace(/[^A-Z]/gi, "").substring(0, 3).toUpperCase() || "MOD"
  const code = `${prefix}-AI-${Date.now().toString().slice(-4)}`

  const market = await loadMarketContext(levelRef.track.domainId, levelRef.track.domain.trend)

  let generated: ModuleData
  let source: "ollama" | "openai" | "fallback"
  const provider = input.provider as LLMProvider | undefined
  const admin = input.userId ? await db.user.findUnique({ where: { id: input.userId as string }, select: { language: true } }) : null
  const lang: LLMLang = (input.lang as LLMLang | undefined) ?? admin?.language ?? "FR"

  try {
    const result = await withBudget(generateModuleWithLLM({ topic, level, durationDays, domain, code, provider, lang, market }), "AI_MODULE")
    generated = result.data
    source = result.source
  } catch (err) {
    logger.warn("[AI_MODULE] providers failed, fallback", { error: err instanceof Error ? err.message : String(err) })
    generated = generateModuleFallback({ topic, level, durationDays, domain, code })
    source = "fallback"
  }

  const count = await db.module.count({ where: { levelId } })

  const moduleData = await db.module.create({
    data: {
      levelId,
      code: generated.code,
      title: generated.title,
      description: generated.description,
      level: level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
      order: count + 1,
      durationDays,
      gpaWeight: level === "ADVANCED" ? 3 : level === "INTERMEDIATE" ? 2 : 1,
      isPublished: false,
      exercises: { create: generated.exercises },
      skills: { create: generated.skills.map((s) => ({ name: s })) },
    },
    include: { exercises: true, skills: true },
  })

  return { success: true, module: moduleData, source }
}

type RawGeneratedModule = {
  title?: string
  description?: string
  exercises?: Array<{ title: string; description: string; order: number; difficulty: number; isDefi?: boolean }>
  skills?: string[]
}

function buildModulePrompt({ topic, level, durationDays, domain, market }: {
  topic: string; level: string; durationDays: number; domain: string; market?: MarketContext
}) {
  const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant"
  const marketBlock = market && market.skills.length > 0
    ? `\nCompétences en demande sur ce marché : ${market.skills.slice(0, 10).map((s) => s.name).join(", ")} — intègre-les si pertinent.`
    : ""
  return `Génère un module de formation complet sur : "${topic}"
Niveau : ${levelLabel} | Durée : ${durationDays} jours | Domaine : ${domain}${marketBlock}

Structure JSON exacte attendue :
{
  "title": "Titre concis (max 60 caractères)",
  "description": "Description pédagogique engageante (150-200 caractères)",
  "exercises": [
    { "title": "...", "description": "...", "order": 1, "difficulty": 1, "isDefi": false },
    { "title": "...", "description": "...", "order": 2, "difficulty": 2, "isDefi": false },
    { "title": "...", "description": "...", "order": 3, "difficulty": 3, "isDefi": true }
  ],
  "skills": ["Compétence 1", "Compétence 2", "Compétence 3"]
}`
}

async function generateModuleWithLLM({ topic, level, durationDays, domain, code, provider, lang, market }: {
  topic: string; level: string; durationDays: number; domain: string; code: string; provider?: LLMProvider; lang?: LLMLang; market?: MarketContext
}): Promise<{ data: ModuleData; source: LLMProvider }> {
  const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant"
  const { data: parsed, source } = await llmGenerateJson<RawGeneratedModule>({
    system: `Tu es un expert en ingénierie pédagogique spécialisé dans le domaine "${domain}". Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code.`,
    prompt: buildModulePrompt({ topic, level, durationDays, domain, market }),
    temperature: 0.7,
    maxTokens: 800,
    provider,
    timeoutMs: 60_000,
    jsonSchema: jsonSchemaSpec("generated_module", MODULE_JSON_SCHEMA),
    lang,
  })

  return {
    source,
    data: {
      code,
      title: parsed.title ?? `${topic} — ${levelLabel}`,
      description: parsed.description ?? "",
      exercises: (parsed.exercises ?? []).map((e, i) => ({
        title: e.title,
        description: e.description,
        order: e.order ?? i + 1,
        difficulty: Math.min(Math.max(e.difficulty ?? 1, 1), 3),
        isDefi: e.isDefi ?? false,
      })),
      skills: (parsed.skills ?? []).slice(0, 5),
    },
  }
}

function generateModuleFallback({ topic, level, durationDays, domain, code }: {
  topic: string; level: string; durationDays: number; domain: string; code: string
}): ModuleData {
  const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2]
  const label = level === "ADVANCED" ? "Maîtrise" : level === "INTERMEDIATE" ? "Pratique" : "Introduction"

  return {
    code,
    title: `${topic} — ${label}`,
    description: `Module centré sur "${topic}" dans le domaine ${domain}. Couvre les concepts fondamentaux, la mise en pratique et un projet de consolidation sur ${durationDays} jours.`,
    exercises: [
      { title: `Découverte — ${topic}`, description: `Explore les bases de ${topic}. Lis la documentation et complète les exemples guidés.`, order: 1, difficulty: difficulties[0], isDefi: false },
      { title: `Application — Mini-projet ${topic}`, description: `Construis un mini-projet fonctionnel en appliquant les concepts du brief.`, order: 2, difficulty: difficulties[1], isDefi: false },
      { title: "Défi — Va plus loin", description: "Ajoute une fonctionnalité non demandée, optimise ou rédige des tests unitaires.", order: 3, difficulty: difficulties[2], isDefi: true },
    ],
    skills: [
      `Comprendre et utiliser ${topic}`,
      "Produire un livrable professionnel",
      "Documenter et tester son code",
    ],
  }
}

// ─── Track generation (2 passes + contexte marché/learner + critique) ─────────

const trackGenerateSchema = z.object({
  domainId: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  targetJob: z.string().min(1),
  description: z.string().optional(),
  levelCount: z.number().optional(),
  modulesPerLevel: z.number().optional(),
  durationDays: z.number().optional(),
  provider: z.string().optional(),
  lang: z.enum(["FR", "EN"]).optional(),
  forUserId: z.string().optional(),       // personnalise pour un learner précis (TrackRequest)
  trackRequestId: z.string().optional(),  // lie la demande au track généré
})

router.post("/tracks/generate", async (req, res) => {
  const parsed = trackGenerateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: "domainId, name, slug, targetJob requis." })
    return
  }
  const normalizedSlug = parsed.data.slug.trim().toLowerCase()
  const existing = await db.track.findUnique({ where: { slug: normalizedSlug } })
  if (existing) {
    res.status(409).json({ error: "Ce slug est déjà utilisé." })
    return
  }
  const job = await createGenerationJob("track", { ...parsed.data, slug: normalizedSlug, userId: req.user!.userId }, req.user!.userId)
  res.status(202).json({ jobId: job.id, status: job.status })
})

async function executeTrackGeneration(input: Record<string, unknown>): Promise<unknown> {
  const { domainId, name, targetJob, description, levelCount = 3, modulesPerLevel = 4, durationDays = 3 } = input as {
    domainId: string; name: string; slug: string; targetJob: string; description?: string
    levelCount?: number; modulesPerLevel?: number; durationDays?: number; forUserId?: string
    provider?: string; lang?: "FR" | "EN"; userId?: string; trackRequestId?: string
  }
  const normalizedSlug = (input.slug as string).trim().toLowerCase()

  const domain = await db.domain.findUnique({ where: { id: domainId } })
  if (!domain) throw new Error("Domaine introuvable.")

  const existing = await db.track.findUnique({ where: { slug: normalizedSlug } })
  if (existing) throw new Error("Ce slug est déjà utilisé (conflit détecté pendant le job).")

  const provider = input.provider as LLMProvider | undefined
  const admin = input.userId ? await db.user.findUnique({ where: { id: input.userId as string }, select: { language: true } }) : null
  const lang: LLMLang = (input.lang as LLMLang | undefined) ?? admin?.language ?? "FR"

const levelModuleCount = Math.max(1, Math.min(8, Number(modulesPerLevel)))
const levelTotal = Math.max(1, Math.min(6, Number(levelCount)))
const days = Math.max(1, Math.min(14, Number(durationDays)))

const [market, learner] = await Promise.all([
  loadMarketContext(domainId, domain.trend),
  input.forUserId ? loadLearnerContext(input.forUserId as string) : Promise.resolve(undefined),
])

const trackOpts = {
  name, targetJob, domain: domain.name, description,
  levelCount: levelTotal, modulesPerLevel: levelModuleCount, durationDays: days,
  market, learner, provider, lang,
}
let result: TrackGenResult
try {
  result = await withBudget(generateTrack(trackOpts), "AI_TRACK")
} catch (err) {
  logger.warn("[AI_TRACK] generation failed/timed out, fallback", { error: err instanceof Error ? err.message : String(err) })
  result = {
    data: generateTrackFallback(trackOpts),
    source: "fallback",
    critique: null,
    durationDays: effectiveDurationDays(days, learner?.weeklyHours),
  }
}
const generated = result.data
const source = result.source

const track = await db.track.create({
  data: {
    domainId,
    name: generated.name,
    slug: normalizedSlug,
    description: generated.description,
    targetJob: generated.targetJob ?? targetJob,
    estimatedMonths: Math.ceil((levelTotal * levelModuleCount * result.durationDays) / 30),
    language: "FR",
    mode: "AI_GENERATED",
    trackType: "FULL_RECONVERSION",
    isPublished: false,
    levels: {
      create: generated.levels.map((level, levelIndex) => ({
        name: level.name,
        order: levelIndex + 1,
        description: level.description,
        modules: {
          create: level.modules.map((module, moduleIndex) => ({
            code: `${domain.name.replace(/[^A-Z]/gi, "").substring(0, 3).toUpperCase() || "AI"}-L${levelIndex + 1}M${moduleIndex + 1}-${Date.now().toString().slice(-4)}`,
            title: module.title,
            description: module.description,
            level: module.level,
            order: moduleIndex + 1,
            durationDays: result.durationDays,
            gpaWeight: module.level === "ADVANCED" ? 3 : module.level === "INTERMEDIATE" ? 2 : 1,
            isPublished: false,
            exercises: {
              create: module.exercises.map((ex) => ({
                title: ex.title,
                description: ex.description,
                order: ex.order,
                difficulty: ex.difficulty,
                isDefi: ex.isDefi,
                isBlocking: ex.isDefi,
              })),
            },
            skills: {
              create: module.skills.slice(0, 5).map((skill) => ({ name: skill })),
            },
            exams: {
              create: {
                title: `Évaluation — ${module.title}`,
                description: `Examen final du module ${module.title}.`,
                passingScore: 10,
                maxScore: 20,
                maxAttempts: 3,
              },
            },
          })),
        },
      })),
    },
  },
  include: {
    levels: {
      include: {
        modules: {
          include: { exercises: true, skills: true },
        },
      },
    },
  },
})

// Lie la TrackRequest d'origine au track généré (statut GENERATED) + notifie le learner.
if (input.trackRequestId) {
  const request = await db.trackRequest.findUnique({ where: { id: input.trackRequestId as string } })
  if (request && ["PENDING", "REVIEWING"].includes(request.status)) {
    await db.trackRequest.update({
      where: { id: request.id },
      data: { status: "GENERATED", trackId: track.id },
    })
    notifyUser(request.userId, {
      type: "track_request",
      title: "Ton parcours est en préparation",
      message: `Ta demande "${request.topic}" est en cours de génération : "${track.name}". Tu seras notifié à sa publication.`,
      link: `/track/${track.slug}`,
    }).catch((err) => logger.error("[TRACK_REQUEST_NOTIFY]", { error: err instanceof Error ? err.message : String(err) }))
  }
}

// Guided projects : un brouillon par module, en jobs indépendants — les échecs
// sont isolés et le résultat se relit dans l'éditeur admin avant publication.
for (const level of track.levels) {
  for (const module of level.modules) {
    if (input.userId) {
      await createGenerationJob("guided-project", { moduleId: module.id, userId: input.userId }, input.userId as string)
    }
  }
}

logger.info("[AI_TRACK] generated", { trackId: track.id, source, durationDays: result.durationDays, critique: result.critique })
return { success: true, track, source, critique: result.critique, durationDays: result.durationDays }

}

registerJobRunner("module", executeModuleGeneration)
registerJobRunner("track", executeTrackGeneration)

export default router

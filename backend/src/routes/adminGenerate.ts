import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { llmGenerateJson, jsonSchemaSpec, type LLMProvider, type LLMLang } from "../lib/llm"
import { createGenerationJob, registerJobRunner } from "../lib/generation-jobs"

const router = Router()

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

const TRACK_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "description", "targetJob", "levels"],
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    targetJob: { type: "string" },
    levels: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "description", "modules"],
        properties: {
          name: { type: "string" },
          description: { type: "string" },
          modules: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["title", "description", "level", "exercises", "skills"],
              properties: {
                title: { type: "string" },
                description: { type: "string" },
                level: { type: "string", enum: ["BEGINNER", "INTERMEDIATE", "ADVANCED"] },
                exercises: { type: "array", items: EXERCISE_JSON_SCHEMA },
                skills: { type: "array", items: { type: "string" } },
              },
            },
          },
        },
      },
    },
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

// ─── Types ────────────────────────────────────────────────────────────────────

type ModuleData = {
  code: string
  title: string
  description: string
  exercises: { title: string; description: string; order: number; difficulty: number; isDefi: boolean }[]
  skills: string[]
}

type TrackData = {
  name: string
  description: string
  targetJob: string
  levels: LevelData[]
}

type LevelData = {
  name: string
  description: string
  modules: TrackModuleData[]
}

type TrackModuleData = {
  title: string
  description: string
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED"
  exercises: { title: string; description: string; order: number; difficulty: number; isDefi: boolean }[]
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

  let generated: ModuleData
  let source: "ollama" | "openai" | "fallback"
  const provider = input.provider as LLMProvider | undefined
  const admin = input.userId ? await db.user.findUnique({ where: { id: input.userId as string }, select: { language: true } }) : null
  const lang: LLMLang = (input.lang as LLMLang | undefined) ?? admin?.language ?? "FR"

  try {
    const result = await generateModuleWithLLM({ topic, level, durationDays, domain, code, provider, lang })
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

function buildModulePrompt({ topic, level, durationDays, domain }: {
  topic: string; level: string; durationDays: number; domain: string
}) {
  const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant"
  return `Génère un module de formation complet sur : "${topic}"
Niveau : ${levelLabel} | Durée : ${durationDays} jours | Domaine : ${domain}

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

async function generateModuleWithLLM({ topic, level, durationDays, domain, code, provider, lang }: {
  topic: string; level: string; durationDays: number; domain: string; code: string; provider?: LLMProvider; lang?: LLMLang
}): Promise<{ data: ModuleData; source: LLMProvider }> {
  const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant"
  const { data: parsed, source } = await llmGenerateJson<RawGeneratedModule>({
    system: `Tu es un expert en ingénierie pédagogique spécialisé dans le domaine "${domain}". Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code.`,
    prompt: buildModulePrompt({ topic, level, durationDays, domain }),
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

// ─── Track generation ─────────────────────────────────────────────────────────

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

// Statut d'un job de génération (polling client, 2-3s).
router.get("/generate/jobs/:id", async (req, res) => {
  const job = await db.generationJob.findUnique({ where: { id: req.params.id } })
  if (!job || job.createdById !== req.user!.userId) {
    res.status(404).json({ error: "Job introuvable." })
    return
  }
  res.json({ id: job.id, type: job.type, status: job.status, result: job.result, error: job.error })
})

async function executeTrackGeneration(input: Record<string, unknown>): Promise<unknown> {
  const { domainId, name, targetJob, description } = input as {
    domainId: string; name: string; slug: string; targetJob: string; description?: string
    levelCount?: number; modulesPerLevel?: number; durationDays?: number
    provider?: string; lang?: "FR" | "EN"; userId?: string
  }
  const normalizedSlug = (input.slug as string).trim().toLowerCase()
  const levelModuleCount = Math.max(1, Math.min(8, Number(input.modulesPerLevel ?? 4)))
  const levelTotal = Math.max(1, Math.min(6, Number(input.levelCount ?? 3)))
  const days = Math.max(1, Math.min(14, Number(input.durationDays ?? 3)))

  const domain = await db.domain.findUnique({ where: { id: domainId } })
  if (!domain) throw new Error("Domaine introuvable.")

  const existing = await db.track.findUnique({ where: { slug: normalizedSlug } })
  if (existing) throw new Error("Ce slug est déjà utilisé (conflit détecté pendant le job).")

  let generated: TrackData
  let source: "ollama" | "openai" | "fallback"
  const provider = input.provider as LLMProvider | undefined
  const admin = input.userId ? await db.user.findUnique({ where: { id: input.userId as string }, select: { language: true } }) : null
  const lang: LLMLang = (input.lang as LLMLang | undefined) ?? admin?.language ?? "FR"

  try {
    const result = await generateTrackWithLLM({ name, targetJob, domain: domain.name, description, levelCount: levelTotal, modulesPerLevel: levelModuleCount, durationDays: days, provider, lang })
    generated = result.data
    source = result.source
  } catch (err) {
    logger.warn("[AI_TRACK] providers failed, fallback", { error: err instanceof Error ? err.message : String(err) })
    generated = generateTrackFallback({ name, targetJob, domain: domain.name, levelCount: levelTotal, modulesPerLevel: levelModuleCount, durationDays: days })
    source = "fallback"
  }

  const track = await db.track.create({
    data: {
      domainId,
      name: generated.name,
      slug: normalizedSlug,
      description: generated.description,
      targetJob: generated.targetJob ?? targetJob,
      estimatedMonths: Math.ceil((levelTotal * levelModuleCount * days) / 30),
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
              durationDays: days,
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

  logger.info("[AI_TRACK] generated", { trackId: track.id, source })
  return { success: true, track, source }
}

function buildTrackPrompt(opts: {
  name: string
  targetJob: string
  domain: string
  description?: string
  levelCount: number
  modulesPerLevel: number
  durationDays: number
}) {
  return `Tu es un architecte pédagogique expert en reconversion professionnelle.
Conçois un parcours complet intitulé "${opts.name}" menant au métier de ${opts.targetJob} dans le domaine "${opts.domain}".
${opts.description ? `Contexte : ${opts.description}` : ""}

Le parcours contient ${opts.levelCount} niveaux, chacun avec ${opts.modulesPerLevel} modules de ${opts.durationDays} jours.
Chaque module comprend 3 exercices (2 classiques puis 1 défi) et 3 à 5 compétences acquises.

Réponds UNIQUEMENT en JSON valide, sans markdown, avec cette structure exacte :
{
  "name": "Titre du parcours",
  "description": "Description du parcours (150-250 caractères)",
  "targetJob": "Intitulé métier visé",
  "levels": [
    {
      "name": "Nom du niveau 1",
      "description": "Objectifs du niveau",
      "modules": [
        {
          "title": "Titre du module",
          "description": "Description pédagogique",
          "level": "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
          "exercises": [
            { "title": "...", "description": "...", "order": 1, "difficulty": 1, "isDefi": false },
            { "title": "...", "description": "...", "order": 2, "difficulty": 2, "isDefi": false },
            { "title": "...", "description": "...", "order": 3, "difficulty": 3, "isDefi": true }
          ],
          "skills": ["Compétence 1", "Compétence 2", "Compétence 3"]
        }
      ]
    }
  ]
}

JSON :`
}

async function generateTrackWithLLM(opts: Parameters<typeof buildTrackPrompt>[0] & { provider?: LLMProvider; lang?: LLMLang }): Promise<{ data: TrackData; source: LLMProvider }> {
  const { provider, lang, ...promptOpts } = opts
  const { data: parsed, source } = await llmGenerateJson<unknown>({
    system: "Tu es un architecte pédagogique expert en reconversion professionnelle. Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code.",
    prompt: buildTrackPrompt(promptOpts),
    temperature: 0.7,
    maxTokens: 2500,
    provider,
    timeoutMs: 120_000,
    jsonSchema: jsonSchemaSpec("generated_track", TRACK_JSON_SCHEMA),
    lang,
  })
  return { data: normalizeTrackData(parsed), source }
}

function normalizeTrackData(parsed: unknown): TrackData {
  const p = parsed as Record<string, unknown>
  return {
    name: typeof p.name === "string" ? p.name : "Parcours généré",
    description: typeof p.description === "string" ? p.description : "",
    targetJob: typeof p.targetJob === "string" ? p.targetJob : "",
    levels: ((p.levels ?? []) as unknown[]).map((level: unknown, li: number) => {
      const l = level as Record<string, unknown>
      return {
        name: typeof l.name === "string" ? l.name : `Niveau ${li + 1}`,
        description: typeof l.description === "string" ? l.description : "",
        modules: ((l.modules ?? []) as unknown[]).map((module: unknown, mi: number) => {
          const m = module as Record<string, unknown>
          const levelLabel = typeof m.level === "string" ? m.level.toUpperCase() : "BEGINNER"
          const level = ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(levelLabel)
            ? (levelLabel as "BEGINNER" | "INTERMEDIATE" | "ADVANCED")
            : "BEGINNER"
          const exercises = ((m.exercises ?? []) as unknown[]).map((ex: unknown, i: number) => {
            const e = ex as Record<string, unknown>
            const difficulty = Math.min(Math.max(Number(e.difficulty) || 1, 1), 3)
            return {
              title: typeof e.title === "string" ? e.title : `Exercice ${i + 1}`,
              description: typeof e.description === "string" ? e.description : "",
              order: Number(e.order) || i + 1,
              difficulty,
              isDefi: Boolean(e.isDefi) || difficulty === 3,
            }
          })
          if (exercises.length === 0) {
            const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2]
            exercises.push(
              { title: "Découverte", description: "Explore les concepts fondamentaux.", order: 1, difficulty: difficulties[0], isDefi: false },
              { title: "Application", description: "Mets en pratique sur un mini-projet.", order: 2, difficulty: difficulties[1], isDefi: false },
              { title: "Défi", description: "Va plus loin avec un défi technique.", order: 3, difficulty: difficulties[2], isDefi: true }
            )
          }
          return {
            title: typeof m.title === "string" ? m.title : `Module ${mi + 1}`,
            description: typeof m.description === "string" ? m.description : "",
            level,
            exercises,
            skills: ((m.skills ?? []) as unknown[]).map((s) => String(s)),
          }
        }),
      }
    }),
  }
}

function generateTrackFallback(opts: {
  name: string
  targetJob: string
  domain: string
  levelCount: number
  modulesPerLevel: number
  durationDays: number
}): TrackData {
  const levels: LevelData[] = []
  const levelNames = ["Fondamentaux", "Pratique professionnelle", "Maîtrise avancée", "Spécialisation", "Expertise", "Projet final"]
  const moduleLevelFor = (levelIndex: number, totalLevels: number): "BEGINNER" | "INTERMEDIATE" | "ADVANCED" => {
    if (levelIndex < totalLevels / 3) return "BEGINNER"
    if (levelIndex < (2 * totalLevels) / 3) return "INTERMEDIATE"
    return "ADVANCED"
  }

  for (let li = 0; li < opts.levelCount; li++) {
    const levelName = levelNames[li] ?? `Niveau ${li + 1}`
    const modules: TrackModuleData[] = []
    for (let mi = 0; mi < opts.modulesPerLevel; mi++) {
      const level = moduleLevelFor(li, opts.levelCount)
      const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2]
      modules.push({
        title: `${opts.name} — ${levelName} · Module ${mi + 1}`,
        description: `Module ${mi + 1} du niveau ${levelName} pour le parcours ${opts.name}.`,
        level,
        exercises: [
          { title: "Découverte", description: "Explore les concepts fondamentaux.", order: 1, difficulty: difficulties[0], isDefi: false },
          { title: "Application", description: "Mets en pratique sur un mini-projet.", order: 2, difficulty: difficulties[1], isDefi: false },
          { title: "Défi", description: "Va plus loin avec un défi technique.", order: 3, difficulty: difficulties[2], isDefi: true },
        ],
        skills: ["Comprendre les fondamentaux", "Produire un livrable", "Documenter son travail"],
      })
    }
    levels.push({ name: levelName, description: `Objectifs du niveau ${levelName}.`, modules })
  }

  return {
    name: opts.name,
    description: `Parcours IA généré pour devenir ${opts.targetJob} en ${opts.domain}.`,
    targetJob: opts.targetJob,
    levels,
  }
}

registerJobRunner("module", executeModuleGeneration)
registerJobRunner("track", executeTrackGeneration)

export default router

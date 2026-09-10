import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireAdmin } from "@/lib/auth-guards"
import { logger } from "@/lib/logger"
import { revalidateTag } from "next/cache"

const AI_PROVIDER = (process.env.AI_PROVIDER ?? "ollama") as "ollama" | "openai"
const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434"
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b"
const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ""
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini"

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const body = await req.json()
    const {
      domainId,
      name,
      slug,
      targetJob,
      description,
      levelCount = 3,
      modulesPerLevel = 4,
      durationDays = 3,
      provider = AI_PROVIDER,
    } = body

    if (!domainId || !name?.trim() || !slug?.trim() || !targetJob?.trim()) {
      return NextResponse.json({ error: "domainId, name, slug, targetJob requis." }, { status: 400 })
    }

    const domain = await db.domain.findUnique({ where: { id: domainId } })
    if (!domain) return NextResponse.json({ error: "Domaine introuvable." }, { status: 404 })

    const normalizedSlug = slug.trim().toLowerCase()
    const existing = await db.track.findUnique({ where: { slug: normalizedSlug } })
    if (existing) return NextResponse.json({ error: "Ce slug est déjà utilisé." }, { status: 409 })

    const levelModuleCount = Math.max(1, Math.min(8, Number(modulesPerLevel)))
    const levelTotal = Math.max(1, Math.min(6, Number(levelCount)))
    const days = Math.max(1, Math.min(14, Number(durationDays)))

    let generated: TrackData
    let source: "ollama" | "openai" | "fallback"

    try {
      if (provider === "openai") {
        if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY manquante")
        generated = await generateWithOpenAI({
          name,
          targetJob,
          domain: domain.name,
          description,
          levelCount: levelTotal,
          modulesPerLevel: levelModuleCount,
          durationDays: days,
        })
        source = "openai"
      } else {
        generated = await generateWithOllama({
          name,
          targetJob,
          domain: domain.name,
          description,
          levelCount: levelTotal,
          modulesPerLevel: levelModuleCount,
          durationDays: days,
        })
        source = "ollama"
      }
    } catch (err) {
      logger.warn("[AI_TRACK] provider failed, using fallback", { error: err })
      generated = generateFallback({
        name,
        targetJob,
        domain: domain.name,
        levelCount: levelTotal,
        modulesPerLevel: levelModuleCount,
        durationDays: days,
      })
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
                level: module.level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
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

    revalidateTag("tracks", "max")
    revalidateTag("domains", "max")
    logger.info("Track generated", { trackId: track.id, source, levelCount: levelTotal, moduleCount: track.levels.reduce((acc, l) => acc + l.modules.length, 0) })
    return NextResponse.json({ success: true, track, source }, { status: 201 })
  } catch (err) {
    logger.error("[AI_TRACK_GENERATE]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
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
  modules: ModuleData[]
}

type ModuleData = {
  title: string
  description: string
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED"
  exercises: { title: string; description: string; order: number; difficulty: number; isDefi: boolean }[]
  skills: string[]
}

function buildPrompt(opts: {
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

async function generateWithOllama(opts: Parameters<typeof buildPrompt>[0]): Promise<TrackData> {
  const res = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt: buildPrompt(opts),
      stream: false,
      options: { temperature: 0.7, num_predict: 2500 },
    }),
    signal: AbortSignal.timeout(120000),
  })

  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`)

  const data = await res.json()
  const raw: string = data.response ?? ""
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error("Réponse Ollama non parseable")

  const parsed = JSON.parse(jsonMatch[0])
  return normalizeTrackData(parsed)
}

async function generateWithOpenAI(opts: Parameters<typeof buildPrompt>[0]): Promise<TrackData> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: "Tu es un architecte pédagogique expert en reconversion professionnelle. Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code." },
        { role: "user", content: buildPrompt(opts) },
      ],
      temperature: 0.7,
      max_tokens: 2500,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(60000),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`OpenAI HTTP ${res.status}: ${JSON.stringify(err)}`)
  }

  const data = await res.json()
  const raw: string = data.choices?.[0]?.message?.content ?? ""
  const parsed = JSON.parse(raw)
  return normalizeTrackData(parsed)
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

function generateFallback(opts: {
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
    const modules: ModuleData[] = []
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

export const POST = apiRoute(_POST)

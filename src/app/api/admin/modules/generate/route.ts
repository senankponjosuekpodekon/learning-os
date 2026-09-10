import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

// ─── Config providers ─────────────────────────────────────────────────────────
// AI_PROVIDER = "ollama" | "openai"  (défaut : ollama)
const AI_PROVIDER = (process.env.AI_PROVIDER ?? "ollama") as "ollama" | "openai"

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434"
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b"

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ""
// Recommandé : gpt-4o-mini ($0.15/MTok) — économique et rapide
// Alternatives : gpt-4.1-mini ($0.40), gpt-4.1 ($2.00)
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini"

/**
 * POST /api/admin/modules/generate
 * Génère un module pédagogique complet via IA (Ollama local ou OpenAI).
 * Provider sélectionné par AI_PROVIDER dans .env.local
 * Fallback structuré si IA inaccessible.
 *
 * Body : { levelId, topic, level, durationDays, provider? }
 */
async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { levelId, topic, level = "BEGINNER", durationDays = 3 } = body

    if (!levelId || !topic) {
      return NextResponse.json({ error: "levelId et topic requis." }, { status: 400 })
    }

    const levelRef = await db.level.findUnique({
      where: { id: levelId },
      include: { track: { include: { domain: true } } },
    })
    if (!levelRef) return NextResponse.json({ error: "Niveau introuvable." }, { status: 404 })

    const domain = levelRef.track.domain.name
    const prefix = domain.replace(/[^A-Z]/gi, "").substring(0, 3).toUpperCase() || "MOD"
    const code = `${prefix}-AI-${Date.now().toString().slice(-4)}`

    let generated: ModuleData
    let source: "ollama" | "openai" | "fallback"

    // Le body peut overrider le provider env (utile depuis l'UI)
    const provider: "ollama" | "openai" = body.provider ?? AI_PROVIDER

    try {
      if (provider === "openai") {
        if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY manquante dans .env.local")
        generated = await generateWithOpenAI({ topic, level, durationDays, domain, code })
        source = "openai"
      } else {
        generated = await generateWithOllama({ topic, level, durationDays, domain, code })
        source = "ollama"
      }
    } catch (err) {
      console.warn(`[AI_MODULE] ${provider} inaccessible, fallback structuré.`, err)
      generated = generateFallback({ topic, level, durationDays, domain, code })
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

    return NextResponse.json({ success: true, module: moduleData, source }, { status: 201 })
  } catch (err) {
    console.error("[AI_MODULE_GENERATE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ModuleData = {
  code: string
  title: string
  description: string
  exercises: { title: string; description: string; order: number; difficulty: number; isDefi: boolean }[]
  skills: string[]
}

// ─── Ollama ───────────────────────────────────────────────────────────────────

async function generateWithOllama({ topic, level, durationDays, domain, code }: {
  topic: string; level: string; durationDays: number; domain: string; code: string
}): Promise<ModuleData> {
  const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant"

  const prompt = `Tu es un expert en ingénierie pédagogique spécialisé dans le domaine "${domain}".
Génère un module de formation complet sur le sujet : "${topic}".
Niveau : ${levelLabel}. Durée : ${durationDays} jours.

Réponds UNIQUEMENT en JSON valide, sans markdown, sans explication, avec cette structure exacte :
{
  "title": "Titre du module (50 car max)",
  "description": "Description pédagogique (150-200 car)",
  "exercises": [
    { "title": "Titre exercice 1", "description": "Description exercice 1 (80-120 car)", "order": 1, "difficulty": 1, "isDefi": false },
    { "title": "Titre exercice 2", "description": "Description exercice 2", "order": 2, "difficulty": 2, "isDefi": false },
    { "title": "Titre défi", "description": "Description défi", "order": 3, "difficulty": 3, "isDefi": true }
  ],
  "skills": [
    "Compétence 1 acquise",
    "Compétence 2 acquise",
    "Compétence 3 acquise"
  ]
}

JSON:`

  const res = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      options: { temperature: 0.7, num_predict: 800 },
    }),
    signal: AbortSignal.timeout(60000), // 60s timeout
  })

  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`)

  const data = await res.json()
  const raw: string = data.response ?? ""

  // Extraire le JSON de la réponse (parfois entouré de texte)
  const jsonMatch = raw.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error("Réponse Ollama non parseable")

  const parsed = JSON.parse(jsonMatch[0])

  return {
    code,
    title: parsed.title ?? `${topic} — ${levelLabel}`,
    description: parsed.description ?? "",
    exercises: (parsed.exercises ?? []).map((e: {
      title: string; description: string; order: number; difficulty: number; isDefi?: boolean
    }, i: number) => ({
      title: e.title,
      description: e.description,
      order: e.order ?? i + 1,
      difficulty: Math.min(Math.max(e.difficulty ?? 1, 1), 3),
      isDefi: e.isDefi ?? false,
    })),
    skills: (parsed.skills ?? []).slice(0, 5),
  }
}

// ─── OpenAI ───────────────────────────────────────────────────────────────────

async function generateWithOpenAI({ topic, level, durationDays, domain, code }: {
  topic: string; level: string; durationDays: number; domain: string; code: string
}): Promise<ModuleData> {
  const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant"

  const systemPrompt = `Tu es un expert en ingénierie pédagogique spécialisé dans le domaine "${domain}".
Tu génères des modules de formation professionnelle de qualité, clairs et actionnables.
Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code.`

  const userPrompt = `Génère un module de formation complet sur : "${topic}"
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

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 800,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(30000),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(`OpenAI HTTP ${res.status}: ${JSON.stringify(err)}`)
  }

  const data = await res.json()
  const raw: string = data.choices?.[0]?.message?.content ?? ""
  const parsed = JSON.parse(raw)

  return {
    code,
    title: parsed.title ?? `${topic} — ${levelLabel}`,
    description: parsed.description ?? "",
    exercises: (parsed.exercises ?? []).map((e: {
      title: string; description: string; order: number; difficulty: number; isDefi?: boolean
    }, i: number) => ({
      title: e.title,
      description: e.description,
      order: e.order ?? i + 1,
      difficulty: Math.min(Math.max(e.difficulty ?? 1, 1), 3),
      isDefi: e.isDefi ?? false,
    })),
    skills: (parsed.skills ?? []).slice(0, 5),
  }
}

// ─── Fallback structuré (sans LLM) ───────────────────────────────────────────

function generateFallback({ topic, level, durationDays, domain, code }: {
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
      { title: `Défi — Va plus loin`, description: `Ajoute une fonctionnalité non demandée, optimise ou rédige des tests unitaires.`, order: 3, difficulty: difficulties[2], isDefi: true },
    ],
    skills: [
      `Comprendre et utiliser ${topic}`,
      `Produire un livrable professionnel`,
      `Documenter et tester son code`,
    ],
  }
}

export const POST = apiRoute(_POST)

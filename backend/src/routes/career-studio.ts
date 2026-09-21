import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { llmGenerateJson, jsonSchemaSpec, type LLMLang } from "../lib/llm"
import { consumeAiQuota } from "../lib/ai-quota"
import { getPrompt } from "../lib/prompts"

const router = Router()

// ─── Schémas de sortie stricts ────────────────────────────────────────────────

const TASKS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["tasks"],
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "label"],
        properties: {
          id: { type: "string" },
          label: { type: "string" },
        },
      },
    },
  },
}

const SKILLS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["skills"],
  properties: {
    skills: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "name", "rationale"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          rationale: { type: "string" },
        },
      },
    },
  },
}

const STATEMENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["statement"],
  properties: {
    statement: { type: "string" },
  },
}

const PATHS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["paths"],
  properties: {
    paths: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "matchReason", "skillsOverlap", "gapSkills"],
        properties: {
          title: { type: "string" },
          matchReason: { type: "string" },
          skillsOverlap: { type: "array", items: { type: "string" } },
          gapSkills: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function userLang(userId: string): Promise<LLMLang | undefined> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { language: true } })
  return user?.language
}

// ─── Étape 1 : rôle → tâches probables ────────────────────────────────────────

const tasksSchema = z.object({
  role: z.string().min(1).max(200),
  industry: z.string().max(200).optional(),
})

router.post("/tasks", authMiddleware, async (req, res) => {
  try {
    const parsed = tasksSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "role requis." })
      return
    }
    const { role, industry } = parsed.data

    // Gate freemium : démarrer le wizard consomme 1 usage (les étapes suivantes sont libres).
    const quota = await consumeAiQuota(req.user!.userId, "career_studio")
    if (!quota.allowed) {
      res.status(429).json({
        error: "Quota gratuit mensuel atteint pour le Career Studio.",
        upgradeRequired: true,
        limit: quota.limit,
      })
      return
    }

    const lang = await userLang(req.user!.userId)

    // Override admin possible (clé "career_studio.tasks") — placeholders : {{role}}, {{industry}}.
    const tasksPrompt = await getPrompt(
      "career_studio.tasks",
      `Tu es un expert du marché du travail. Pour le rôle "${role}"${industry ? ` dans le secteur "${industry}"` : ""}, liste 8 à 12 tâches concrètes qu'une personne occupant ce poste réalise typiquement.

Réponds UNIQUEMENT en JSON valide :
{ "tasks": [ { "id": "t1", "label": "description courte de la tâche" } ] }
JSON :`,
      { role, industry: industry ?? "" },
    )

    try {
      const { data } = await llmGenerateJson<{ tasks?: { id?: string; label?: string }[] }>({
        prompt: tasksPrompt,
        temperature: 0.6,
        maxTokens: 800,
        jsonSchema: jsonSchemaSpec("career_tasks", TASKS_SCHEMA),
        lang,
      })

      const tasks = (data.tasks ?? []).map((t, i) => ({ id: t.id ?? `t${i + 1}`, label: t.label ?? "" })).filter((t) => t.label)
      res.json({ tasks })
    } catch (llmErr) {
      logger.error("[CAREER_TASKS_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[CAREER_TASKS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération des tâches." })
  }
})

// ─── Étape 2 : tâches/experiences → transferable skills ───────────────────────

const skillsSchema = z.object({
  tasks: z.array(z.string().min(1)).min(1).max(30),
  source: z.string().max(300).optional(),
})

router.post("/skills", authMiddleware, async (req, res) => {
  try {
    const parsed = skillsSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "tasks requis (liste non vide)." })
      return
    }
    const { tasks, source } = parsed.data
    const lang = await userLang(req.user!.userId)

    const taskList = tasks.map((t, i) => `${i + 1}. ${t}`).join("\n")

    // Override admin possible (clé "career_studio.skills") — placeholders : {{taskList}}, {{source}}.
    const skillsPrompt = await getPrompt(
      "career_studio.skills",
      `Tu es un expert en reconversion professionnelle. À partir de ces tâches réalisées${source ? ` (contexte : ${source})` : ""}, identifie les compétences transférables (transferable skills) qu'elles démontrent.

Tâches :
${taskList}

Pour chaque skill, explique en une phrase pourquoi ces tâches la démontrent. Réponds UNIQUEMENT en JSON valide :
{ "skills": [ { "id": "s1", "name": "Problem Solving", "rationale": "Ces tâches impliquent..." } ] }
JSON :`,
      { taskList, source: source ?? "" },
    )

    try {
      const { data } = await llmGenerateJson<{ skills?: { id?: string; name?: string; rationale?: string }[] }>({
        prompt: skillsPrompt,
        temperature: 0.5,
        maxTokens: 1000,
        jsonSchema: jsonSchemaSpec("career_skills", SKILLS_SCHEMA),
        lang,
      })

      const skills = (data.skills ?? [])
        .map((s, i) => ({ id: s.id ?? `s${i + 1}`, name: s.name ?? "", rationale: s.rationale ?? "" }))
        .filter((s) => s.name)
      res.json({ skills })
    } catch (llmErr) {
      logger.error("[CAREER_SKILLS_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[CAREER_SKILLS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération des compétences." })
  }
})

// ─── Étape 3 : profil complet → career identity statement ─────────────────────

const statementSchema = z.object({
  skills: z.array(z.string().min(1)).min(1).max(40),
  experiences: z.array(z.string().min(1)).max(10).optional(),
  education: z.array(z.string().min(1)).max(10).optional(),
  interests: z.array(z.string().min(1)).max(10).optional(),
})

router.post("/statement", authMiddleware, async (req, res) => {
  try {
    const parsed = statementSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "skills requis (liste non vide)." })
      return
    }
    const { skills, experiences, education, interests } = parsed.data
    const lang = await userLang(req.user!.userId)

    const block = (label: string, items?: string[]) => (items?.length ? `${label} : ${items.join(", ")}` : "")
    const profile = [
      `Compétences : ${skills.join(", ")}`,
      block("Expériences", experiences),
      block("Formation", education),
      block("Centres d'intérêt", interests),
    ].filter(Boolean).join("\n")

    // Override admin possible (clé "career_studio.statement") — placeholder : {{profile}}.
    const statementPrompt = await getPrompt(
      "career_studio.statement",
      `Tu es un coach carrière. Rédige un "career identity statement" — 3 à 4 phrases à la première personne qui présentent la valeur professionnelle du candidat.

Profil :
${profile}

Règles : spécifique (pas de clichés), positif sans arrogance, concis, orienté vers ce que le candidat apporte à un employeur. Réponds UNIQUEMENT en JSON valide :
{ "statement": "..." }
JSON :`,
      { profile },
    )

    try {
      const { data } = await llmGenerateJson<{ statement?: string }>({
        prompt: statementPrompt,
        temperature: 0.7,
        maxTokens: 500,
        jsonSchema: jsonSchemaSpec("career_statement", STATEMENT_SCHEMA),
        lang,
      })

      res.json({ statement: data.statement ?? "" })
    } catch (llmErr) {
      logger.error("[CAREER_STATEMENT_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[CAREER_STATEMENT]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération du statement." })
  }
})

// ─── Étape 4 : skills → pistes de carrière ────────────────────────────────────

const pathsSchema = z.object({
  skills: z.array(z.string().min(1)).min(1).max(40),
  interests: z.array(z.string().min(1)).max(10).optional(),
})

router.post("/paths", authMiddleware, async (req, res) => {
  try {
    const parsed = pathsSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "skills requis (liste non vide)." })
      return
    }
    const { skills, interests } = parsed.data
    const lang = await userLang(req.user!.userId)

    // Override admin possible (clé "career_studio.paths") — placeholders : {{skills}}, {{interests}}.
    const pathsPrompt = await getPrompt(
      "career_studio.paths",
      `Tu es un conseiller en orientation. À partir de ces compétences transférables${interests?.length ? ` et centres d'intérêt` : ""}, propose 5 à 8 pistes de carrière réalistes.

Compétences : ${skills.join(", ")}
${interests?.length ? `Intérêts : ${interests.join(", ")}` : ""}

Pour chaque piste : pourquoi ça matche, quelles skills du candidat s'y appliquent, et quelles skills manqueraient. Réponds UNIQUEMENT en JSON valide :
{
  "paths": [
    {
      "title": "Chef de projet",
      "matchReason": "...",
      "skillsOverlap": ["communication", "organisation"],
      "gapSkills": ["gestion de budget"]
    }
  ]
}
JSON :`,
      { skills: skills.join(", "), interests: interests?.join(", ") ?? "" },
    )

    try {
      const { data } = await llmGenerateJson<{
        paths?: { title?: string; matchReason?: string; skillsOverlap?: string[]; gapSkills?: string[] }[]
      }>({
        prompt: pathsPrompt,
        temperature: 0.6,
        maxTokens: 1500,
        jsonSchema: jsonSchemaSpec("career_paths", PATHS_SCHEMA),
        lang,
      })

      const paths = (data.paths ?? [])
        .map((p) => ({
          title: p.title ?? "",
          matchReason: p.matchReason ?? "",
          skillsOverlap: p.skillsOverlap ?? [],
          gapSkills: p.gapSkills ?? [],
        }))
        .filter((p) => p.title)
      res.json({ paths })
    } catch (llmErr) {
      logger.error("[CAREER_PATHS_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[CAREER_PATHS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération des pistes." })
  }
})

export default router

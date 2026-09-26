import { llmGenerateJson, jsonSchemaSpec, type LLMProvider, type LLMLang } from "./llm"
import { logger } from "./logger"

// ─── Types ────────────────────────────────────────────────────────────────────

export type GeneratedExercise = {
  title: string
  description: string
  order: number
  difficulty: number
  isDefi: boolean
}

export type GeneratedModule = {
  title: string
  description: string
  level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED"
  exercises: GeneratedExercise[]
  skills: string[]
}

export type GeneratedLevel = {
  name: string
  description: string
  modules: GeneratedModule[]
}

export type GeneratedTrack = {
  name: string
  description: string
  targetJob: string
  levels: GeneratedLevel[]
}

// Compétences en demande injectées dans les prompts — aligne le contenu généré
// sur le marché réel (table market_skills, renseignée par l'admin).
export type MarketContext = {
  trend?: string
  skills: { name: string; demandScore: number | null; horizon: string }[]
}

// Profil du learner — personnalise le point de départ, le rythme et les exemples.
export type LearnerContext = {
  level?: string | null       // placementLevel (entry test) ou niveau autodéclaré
  weeklyHours?: number | null
  goal?: string | null
  stack?: string | null
  background?: string | null
  deadline?: string | null
}

export type TrackGenOptions = {
  name: string
  targetJob: string
  domain: string
  description?: string
  levelCount: number
  modulesPerLevel: number
  durationDays: number        // base, ajustée par weeklyHours
  market?: MarketContext
  learner?: LearnerContext
  provider?: LLMProvider
  lang?: LLMLang
  withCritique?: boolean      // passe de revue LLM (défaut : true)
}

export type TrackCritique = {
  approved: boolean
  issues: string[]
}

export type TrackGenResult = {
  data: GeneratedTrack
  source: LLMProvider | "fallback"
  critique: TrackCritique | null
  durationDays: number        // durée effective appliquée
}

// ─── Schémas JSON ─────────────────────────────────────────────────────────────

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

const MODULE_CONTENT_JSON_SCHEMA = {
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
}

const OUTLINE_JSON_SCHEMA = {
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
        required: ["name", "description", "moduleTitles"],
        properties: {
          name: { type: "string" },
          description: { type: "string" },
          moduleTitles: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
}

const LEVEL_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["modules"],
  properties: {
    modules: { type: "array", items: MODULE_CONTENT_JSON_SCHEMA },
  },
}

const CRITIQUE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["approved", "issues"],
  properties: {
    approved: { type: "boolean" },
    issues: { type: "array", items: { type: "string" } },
  },
}

// ─── Contextes injectés dans les prompts ──────────────────────────────────────

function marketBlock(market?: MarketContext): string {
  if (!market || market.skills.length === 0) return ""
  const lines = market.skills
    .slice(0, 15)
    .map((s) => `- ${s.name} (demande : ${s.demandScore ?? "?"}%, horizon : ${s.horizon})`)
    .join("\n")
  return `\nCompétences actuellement en demande sur le marché ${market.trend ? `(tendance : ${market.trend}) ` : ""}:\n${lines}\nIntègre ces compétences dans les modules et les exercices quand c'est pertinent — le parcours doit préparer au marché réel, pas à un programme théorique.\n`
}

function learnerBlock(learner?: LearnerContext): string {
  if (!learner) return ""
  const parts: string[] = []
  if (learner.level) {
    const skip = learner.level === "ADVANCED"
      ? "Le niveau 1 doit partir directement sur des concepts avancés — pas de révision des bases."
      : learner.level === "INTERMEDIATE"
        ? "Le niveau 1 peut condenser les fondamentaux et aller vite à la pratique."
        : "Le niveau 1 doit assumer zéro prérequis et poser les bases progressivement."
    parts.push(`Niveau évalué : ${learner.level}. ${skip}`)
  }
  if (learner.weeklyHours) {
    parts.push(`Disponibilité : ${learner.weeklyHours}h/semaine — calibre le volume de travail des modules en conséquence.`)
  }
  if (learner.goal) parts.push(`Objectif déclaré : "${learner.goal}".`)
  if (learner.background) parts.push(`Expérience existante : "${learner.background}" — pars de ce qui est déjà acquis.`)
  if (learner.stack) parts.push(`Stack/outils déjà connus : ${learner.stack} — réutilise-les dans les exemples et exercices.`)
  if (learner.deadline) parts.push(`Échéance souhaitée : ${learner.deadline} — densifie ou allège le parcours en conséquence.`)
  if (parts.length === 0) return ""
  return `\nProfil de l'apprenant :\n${parts.map((p) => `- ${p}`).join("\n")}\n`
}

// Ajuste durationDays selon la disponibilité réelle : la base suppose ~8h/semaine.
// Moins d'heures → plus de jours par module (clamp 1-14).
export function effectiveDurationDays(base: number, weeklyHours?: number | null): number {
  if (!weeklyHours || weeklyHours <= 0) return base
  const scale = Math.min(3, Math.max(0.5, 8 / weeklyHours))
  return Math.max(1, Math.min(14, Math.round(base * scale)))
}

// ─── Génération de track (2 passes + critique) ────────────────────────────────

const SYSTEM_OUTLINE =
  "Tu es un architecte pédagogique expert en reconversion professionnelle, à jour des demandes du marché. Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code."
const SYSTEM_DETAIL =
  "Tu es un expert en ingénierie pédagogique. Tu conçois des modules orientés pratique avec des livrables concrets. Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code."
const SYSTEM_CRITIQUE =
  "Tu es un directeur pédagogique qui audite des parcours de formation. Tu es exigeant sur la cohérence, la progression et l'adéquation au marché. Réponds UNIQUEMENT en JSON valide."

type OutlineData = {
  name: string
  description: string
  targetJob: string
  levels: { name: string; description: string; moduleTitles: string[] }[]
}

async function generateOutline(opts: TrackGenOptions): Promise<{ data: OutlineData; source: LLMProvider }> {
  const prompt = `Conçois le SQUELETTE d'un parcours complet intitulé "${opts.name}" menant au métier de ${opts.targetJob} dans le domaine "${opts.domain}".
${opts.description ? `Contexte : ${opts.description}` : ""}${marketBlock(opts.market)}${learnerBlock(opts.learner)}
Le parcours contient ${opts.levelCount} niveaux en progression logique (chacun ≈ ${opts.modulesPerLevel} modules de ${opts.durationDays} jours).
Les niveaux vont du fondamental à l'employable : les derniers niveaux doivent produire un portfolio et préparer aux entretiens.

Réponds UNIQUEMENT en JSON valide avec cette structure exacte :
{
  "name": "Titre du parcours",
  "description": "Description du parcours (150-250 caractères)",
  "targetJob": "Intitulé métier visé",
  "levels": [
    { "name": "Nom du niveau", "description": "Objectifs du niveau (1 phrase)", "moduleTitles": ["Titre module 1", "Titre module 2"] }
  ]
}

JSON :`
  const { data, source } = await llmGenerateJson<OutlineData>({
    system: SYSTEM_OUTLINE,
    prompt,
    temperature: 0.7,
    maxTokens: 1200,
    provider: opts.provider,
    timeoutMs: 60_000,
    jsonSchema: jsonSchemaSpec("track_outline", OUTLINE_JSON_SCHEMA),
    lang: opts.lang,
  })
  return { data: normalizeOutline(data, opts), source }
}

function normalizeOutline(data: OutlineData, opts: TrackGenOptions): OutlineData {
  const fallbackNames = ["Fondamentaux", "Pratique professionnelle", "Maîtrise avancée", "Spécialisation", "Expertise", "Projet final"]
  const levels = Array.isArray(data.levels) ? data.levels : []
  return {
    name: typeof data.name === "string" && data.name.trim() ? data.name : opts.name,
    description: typeof data.description === "string" ? data.description : "",
    targetJob: typeof data.targetJob === "string" && data.targetJob.trim() ? data.targetJob : opts.targetJob,
    levels: levels.slice(0, opts.levelCount).map((l, i) => ({
      name: typeof l.name === "string" && l.name.trim() ? l.name : fallbackNames[i] ?? `Niveau ${i + 1}`,
      description: typeof l.description === "string" ? l.description : "",
      moduleTitles: (Array.isArray(l.moduleTitles) ? l.moduleTitles : [])
        .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
        .slice(0, opts.modulesPerLevel),
    })),
  }
}

async function generateLevelDetail(opts: TrackGenOptions, level: OutlineData["levels"][number], levelIndex: number): Promise<GeneratedModule[]> {
  const expected = level.moduleTitles.length || opts.modulesPerLevel
  const prompt = `Parcours "${opts.name}" → métier ${opts.targetJob} (domaine "${opts.domain}").
Niveau ${levelIndex + 1}/${opts.levelCount} : "${level.name}" — ${level.description}
${marketBlock(opts.market)}${learnerBlock(opts.learner)}
Détaille ${expected} modules pour ce niveau, en suivant ces titres : ${level.moduleTitles.map((t) => `"${t}"`).join(", ")}.
Chaque module : 3 exercices concrets (2 classiques puis 1 défi) avec livrables précis, et 3 à 5 compétences vérifiables.
Les descriptions d'exercices doivent dire EXACTEMENT quoi produire (pas "étudie X" mais "livre Y qui fait Z").

JSON attendu :
{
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

JSON :`
  const { data } = await llmGenerateJson<{ modules: unknown[] }>({
    system: SYSTEM_DETAIL,
    prompt,
    temperature: 0.7,
    maxTokens: 2200,
    provider: opts.provider,
    timeoutMs: 120_000,
    jsonSchema: jsonSchemaSpec("track_level_detail", LEVEL_JSON_SCHEMA),
    lang: opts.lang,
  })
  return normalizeModules(data.modules, level.moduleTitles, levelIndex, opts)
}

function normalizeModules(raw: unknown[], titles: string[], levelIndex: number, opts: TrackGenOptions): GeneratedModule[] {
  const defaultLevel = (i: number, total: number): GeneratedModule["level"] =>
    i < total / 3 ? "BEGINNER" : i < (2 * total) / 3 ? "INTERMEDIATE" : "ADVANCED"
  const modules = (Array.isArray(raw) ? raw : []).slice(0, Math.max(titles.length, opts.modulesPerLevel))
  const normalized = modules.map((m, mi) => {
    const mod = m as Record<string, unknown>
    const levelLabel = typeof mod.level === "string" ? mod.level.toUpperCase() : ""
    const level = (["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(levelLabel)
      ? levelLabel
      : defaultLevel(levelIndex, opts.levelCount)) as GeneratedModule["level"]
    const exercises = normalizeExercises(mod.exercises, level)
    return {
      title: typeof mod.title === "string" && mod.title.trim() ? mod.title : titles[mi] ?? `Module ${mi + 1}`,
      description: typeof mod.description === "string" ? mod.description : "",
      level,
      exercises,
      skills: (Array.isArray(mod.skills) ? mod.skills : []).map((s) => String(s)).slice(0, 5),
    }
  })
  // Garantit les titres prévus par l'outline si le LLM en a omis.
  for (let i = normalized.length; i < titles.length && i < opts.modulesPerLevel; i++) {
    normalized.push(fallbackModule(titles[i], defaultLevel(levelIndex, opts.levelCount)))
  }
  return normalized
}

function normalizeExercises(raw: unknown, level: GeneratedModule["level"]): GeneratedExercise[] {
  const exercises = (Array.isArray(raw) ? raw : []).map((e, i) => {
    const ex = e as Record<string, unknown>
    const difficulty = Math.min(Math.max(Number(ex.difficulty) || 1, 1), 3)
    return {
      title: typeof ex.title === "string" ? ex.title : `Exercice ${i + 1}`,
      description: typeof ex.description === "string" ? ex.description : "",
      order: Number(ex.order) || i + 1,
      difficulty,
      isDefi: Boolean(ex.isDefi) || difficulty === 3,
    }
  })
  if (exercises.length === 0) {
    const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2]
    exercises.push(
      { title: "Découverte", description: "Explore les concepts fondamentaux.", order: 1, difficulty: difficulties[0], isDefi: false },
      { title: "Application", description: "Mets en pratique sur un mini-projet.", order: 2, difficulty: difficulties[1], isDefi: false },
      { title: "Défi", description: "Va plus loin avec un défi technique.", order: 3, difficulty: difficulties[2], isDefi: true },
    )
  }
  return exercises
}

function fallbackModule(title: string, level: GeneratedModule["level"]): GeneratedModule {
  const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2]
  return {
    title,
    description: `Module sur ${title}.`,
    level,
    exercises: [
      { title: `Découverte — ${title}`, description: `Explore les bases de ${title}.`, order: 1, difficulty: difficulties[0], isDefi: false },
      { title: `Application — ${title}`, description: "Applique les concepts sur un mini-projet.", order: 2, difficulty: difficulties[1], isDefi: false },
      { title: "Défi — Va plus loin", description: "Ajoute une fonctionnalité ou optimise ton livrable.", order: 3, difficulty: difficulties[2], isDefi: true },
    ],
    skills: [`Comprendre et utiliser ${title}`, "Produire un livrable professionnel", "Documenter son travail"],
  }
}

// Passe 3 — revue critique : cohérence, progression, couverture marché.
// Non bloquante : retourne null si le provider échoue.
async function critiqueTrack(track: GeneratedTrack, opts: TrackGenOptions): Promise<TrackCritique | null> {
  const summary = track.levels
    .map((l, i) => `N${i + 1} "${l.name}" : ${l.modules.map((m) => m.title).join(" | ")}`)
    .join("\n")
  const marketSkills = opts.market?.skills.slice(0, 10).map((s) => s.name).join(", ") || "n/a"
  const allSkills = new Set(track.levels.flatMap((l) => l.modules.flatMap((m) => m.skills.map((s) => s.toLowerCase()))))
  const uncovered = (opts.market?.skills ?? [])
    .filter((s) => ![...allSkills].some((gs) => gs.includes(s.name.toLowerCase()) || s.name.toLowerCase().includes(gs)))
    .map((s) => s.name)

  try {
    const { data } = await llmGenerateJson<{ approved?: boolean; issues?: string[] }>({
      system: SYSTEM_CRITIQUE,
      prompt: `Audite ce parcours "${track.name}" → métier ${track.targetJob} :
${summary}

Compétences marché attendues : ${marketSkills}
${uncovered.length > 0 ? `Compétences marché non couvertes par les skills des modules : ${uncovered.join(", ")}` : "Toutes les compétences marché semblent couvertes."}

Vérifie : progression logique des niveaux, cohérence des titres avec le métier visé, trous majeurs de contenu.
JSON : { "approved": true|false, "issues": ["problème précis 1", ...] }`,
      temperature: 0.3,
      maxTokens: 600,
      provider: opts.provider,
      timeoutMs: 60_000,
      jsonSchema: jsonSchemaSpec("track_critique", CRITIQUE_JSON_SCHEMA),
      lang: opts.lang,
    })
    const issues = (Array.isArray(data.issues) ? data.issues : []).map(String).slice(0, 10)
    if (uncovered.length > 0) issues.push(`Compétences marché non couvertes : ${uncovered.join(", ")}`)
    return { approved: Boolean(data.approved) && issues.length === 0, issues }
  } catch (err) {
    logger.warn("[TRACK_GEN] critique skipped", { error: err instanceof Error ? err.message : String(err) })
    return uncovered.length > 0
      ? { approved: false, issues: [`Compétences marché non couvertes : ${uncovered.join(", ")}`] }
      : null
  }
}

// Fallback déterministe quand les providers LLM échouent (passe outline).
export function generateTrackFallback(opts: TrackGenOptions): GeneratedTrack {
  const levelNames = ["Fondamentaux", "Pratique professionnelle", "Maîtrise avancée", "Spécialisation", "Expertise", "Projet final"]
  const levelFor = (i: number, total: number): GeneratedModule["level"] =>
    i < total / 3 ? "BEGINNER" : i < (2 * total) / 3 ? "INTERMEDIATE" : "ADVANCED"
  const levels: GeneratedLevel[] = []
  for (let li = 0; li < opts.levelCount; li++) {
    const levelName = levelNames[li] ?? `Niveau ${li + 1}`
    const modules: GeneratedModule[] = []
    for (let mi = 0; mi < opts.modulesPerLevel; mi++) {
      modules.push(fallbackModule(`${opts.name} — ${levelName} · Module ${mi + 1}`, levelFor(li, opts.levelCount)))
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

// Point d'entrée : outline → détail par niveau (parallèle) → critique.
// Résistant : un niveau qui échoue → modules fallback pour ce niveau seulement.
export async function generateTrack(opts: TrackGenOptions): Promise<TrackGenResult> {
  const days = effectiveDurationDays(opts.durationDays, opts.learner?.weeklyHours)
  const effective = { ...opts, durationDays: days }

  let outline: OutlineData
  let source: LLMProvider | "fallback" = "fallback"
  try {
    const result = await generateOutline(effective)
    outline = result.data
    source = result.source
  } catch (err) {
    logger.warn("[TRACK_GEN] outline failed, full fallback", { error: err instanceof Error ? err.message : String(err) })
    return { data: generateTrackFallback(effective), source: "fallback", critique: null, durationDays: days }
  }
  // Outline vide → track sans niveaux serait inutilisable.
  if (outline.levels.length === 0) {
    logger.warn("[TRACK_GEN] empty outline, full fallback")
    return { data: generateTrackFallback(effective), source: "fallback", critique: null, durationDays: days }
  }

  const levels: GeneratedLevel[] = await Promise.all(
    outline.levels.map(async (level, li) => {
      try {
        const modules = await generateLevelDetail(effective, level, li)
        return { name: level.name, description: level.description, modules }
      } catch (err) {
        logger.warn("[TRACK_GEN] level detail failed, fallback", { level: level.name, error: err instanceof Error ? err.message : String(err) })
        const fallbackLevel = (li < outline.levels.length / 3 ? "BEGINNER" : li < (2 * outline.levels.length) / 3 ? "INTERMEDIATE" : "ADVANCED") as GeneratedModule["level"]
        const titles = level.moduleTitles.length > 0 ? level.moduleTitles : Array.from({ length: opts.modulesPerLevel }, (_, i) => `${level.name} · Module ${i + 1}`)
        return { name: level.name, description: level.description, modules: titles.slice(0, opts.modulesPerLevel).map((t) => fallbackModule(t, fallbackLevel)) }
      }
    })
  )

  const track: GeneratedTrack = {
    name: outline.name,
    description: outline.description,
    targetJob: outline.targetJob,
    levels,
  }

  const critique = opts.withCritique === false ? null : await critiqueTrack(track, effective)
  if (critique && !critique.approved) {
    logger.info("[TRACK_GEN] critique issues", { issues: critique.issues })
  }

  return { data: track, source, critique, durationDays: days }
}

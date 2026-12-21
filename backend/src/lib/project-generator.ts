// Génération IA de guided projects au format IBM Skills Network.
// Le LLM produit un BROUILLON — jamais publié directement : le lint éditorial
// vérifie les règles et l'humain relit dans l'éditeur avant publication.

import { z } from "zod"
import { llmGenerateJson, jsonSchemaSpec, type LLMProvider, type LLMLang } from "./llm"
import { lintGuidedProject, type LintIssue } from "./project-lint"

export type ProjectGenInput = {
  moduleTitle: string
  moduleDescription: string
  skills: string[]
  targetJob: string
  domain: string
  lang?: LLMLang
  provider?: LLMProvider
}

export type GeneratedStep = {
  order: number
  title: string
  why: string
  instructions: string
  expectedResult: string
  hint?: string | null
  solution?: string | null
  checkType: "COMMAND" | "FILE_ASSERT" | "AI_REVIEW"
  checkCommand?: string | null
  checkFiles?: Record<string, string> | null
  checkConfig?: Record<string, unknown> | null
  isExercise: boolean
}

export type GeneratedProject = {
  code: string
  title: string
  promise: string
  previewDescription: string
  estimatedMinutes: number
  environmentNotes?: string | null
  starterFiles?: Record<string, string> | null
  steps: GeneratedStep[]
}

const STEP_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["order", "title", "why", "instructions", "expectedResult", "hint", "checkType", "checkCommand", "checkFiles", "checkConfig", "isExercise"],
  properties: {
    order: { type: "number" },
    title: { type: "string" },
    why: { type: "string" },
    instructions: { type: "string" },
    expectedResult: { type: "string" },
    hint: { type: ["string", "null"] },
    checkType: { type: "string", enum: ["COMMAND", "FILE_ASSERT", "AI_REVIEW"] },
    checkCommand: { type: ["string", "null"] },
    checkFiles: { type: ["object", "null"] },
    checkConfig: { type: ["object", "null"] },
    isExercise: { type: "boolean" },
  },
} as const

const PROJECT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["code", "title", "promise", "previewDescription", "estimatedMinutes", "environmentNotes", "starterFiles", "steps"],
  properties: {
    code: { type: "string" },
    title: { type: "string" },
    promise: { type: "string" },
    previewDescription: { type: "string" },
    estimatedMinutes: { type: "number" },
    environmentNotes: { type: ["string", "null"] },
    starterFiles: { type: ["object", "null"] },
    steps: { type: "array", items: STEP_SCHEMA },
  },
} as const

const SYSTEM =
  "Tu es un concepteur pédagogique expert du format « guided project » (modèle IBM Skills Network). " +
  "Tu conçois des projets où l'apprenant CONSTRUIT un artefact réel en une séance, vérifié automatiquement étape par étape. " +
  "Réponds UNIQUEMENT en JSON valide."

const FORMAT_RULES = `RÈGLES DU FORMAT — toutes bloquantes, le lint éditorial rejette sinon :
1. PROMESSE orientée artefact : ce que l'apprenant AURA CONSTRUIT à la fin, pas ce qu'il "apprendra".
2. previewDescription : description concrète de l'artefact final (visible avant de commencer — c'est ce qui retient l'apprenant).
3. 30 à 60 minutes au total — UNE séance.
4. 4 à 6 étapes. Chaque étape : pourquoi (lien avec les étapes voisines, jamais "exécutez ceci"), instructions markdown précises, résultat attendu observable ("vous devriez voir…"), indice replié.
5. FADE ANTI-COPYCAT : le dernier tiers contient au moins une étape isExercise=true où le scaffolding disparaît — l'apprenant décide, tu ne donnes plus le code.
6. Au moins une étape sur deux a une vérification automatique. JAMAIS de validation sur parole.

TYPES DE VÉRIFICATION — choisis selon la nature de l'artefact :
- COMMAND (code JavaScript/Node UNIQUEMENT) : checkCommand de la forme "node verify-N.cjs" (N = numéro d'étape).
  CONTRAINTES STRICTES du sandbox : AUCUN réseau (pas de npm install, pas de curl), Node.js pur sans dépendances,
  les fichiers de test dans checkFiles doivent être en .cjs (CommonJS) car le package.json de l'apprenant peut être ESM.
  Le test peut lancer le serveur de l'apprenant en child_process et le tester en HTTP sur 127.0.0.1 avec process.env.PORT.
  Le test exit(1) avec message français si échec, exit(0) si succès.
- FILE_ASSERT (artefact structuré : JSON, document, config) : checkConfig { "file": "chemin", "mustContain": ["chaîne requise", ...], "mustBeJson": bool, "jsonKeys": ["chemin.pointé"] }.
  Les mustContain doivent être des chaînes EXACTES que les instructions demandent explicitement de produire — sinon l'apprenant ne peut pas deviner.
- AI_REVIEW (production textuelle évaluée qualitativement) : checkConfig { "file": "chemin", "rubric": "critères notés en pourcentages", "minScore": 0.6 }.
  La rubric détaille les critères avec leurs pondérations. minScore entre 0.5 et 0.7 (0.7 pour l'exercice final).
- Pour un même projet, tu peux mélanger les types selon les étapes.
- starterFiles : fichiers de départ du workspace (squelettes, jamais la solution). null si inutile.`

export async function generateGuidedProjectDraft(input: ProjectGenInput): Promise<{ project: GeneratedProject; lintIssues: LintIssue[] }> {
  const prompt = `Conçois un guided project pour le module "${input.moduleTitle}" du parcours menant au métier de ${input.targetJob} (domaine "${input.domain}").

Description du module : ${input.moduleDescription}
Compétences visées : ${input.skills.join(", ")}

${FORMAT_RULES}

Le projet doit incarner UNE compétence centrale du module en la faisant pratiquer sur un cas réel — pas un résumé du module.
Le "code" est un slug unique en minuscules-tirets (ex. "analyse-capteurs-seuils").

JSON attendu :
{
  "code": "slug-unique",
  "title": "Titre-tâche (ce que l'apprenant construit)",
  "promise": "...",
  "previewDescription": "...",
  "estimatedMinutes": 45,
  "environmentNotes": "contexte de travail ou null",
  "starterFiles": { "chemin": "contenu" } ou null,
  "steps": [ { "order": 1, "title": "...", "why": "...", "instructions": "markdown...", "expectedResult": "...", "hint": "...", "checkType": "COMMAND|FILE_ASSERT|AI_REVIEW", "checkCommand": "node verify-1.cjs ou null", "checkFiles": { "verify-1.cjs": "code du test" } ou null, "checkConfig": {...} ou null, "isExercise": false } ]
}

JSON :`

  const { data } = await llmGenerateJson<GeneratedProject>({
    system: SYSTEM,
    prompt,
    temperature: 0.6,
    maxTokens: 8000,
    provider: input.provider,
    timeoutMs: 240_000, // gpt-oss-120b génère lentement le JSON complet — 120s ne suffit pas toujours
    // Job asynchrone : pas de proxy devant — le JSON complet d'un projet guidé
    // dépasse régulièrement le plafond synchrone de 80s sur Groq.
    totalBudgetMs: 600_000, // 2 tentatives x 240s + fallback doivent tenir dans le budget
    jsonSchema: jsonSchemaSpec("guided_project", PROJECT_JSON_SCHEMA as Record<string, unknown>),
    // Validation zod en plus du jsonSchema : les providers qui refusent le strict
    // mode retombent sur du JSON simple — la forme est revérifiée quoi qu'il arrive.
    // cast : le schéma zod a des nullish que le type cible resserre — le normalizeur assainit ensuite.
    schema: generatedProjectSchema as z.ZodType<GeneratedProject>,
    lang: input.lang ?? "FR",
  })

  const project = normalizeProject(data, input)
  const lintIssues = lintGuidedProject(project)
  return { project, lintIssues }
}

// Le LLM produit parfois des configs mal typées (rubric en objet, mustContain en
// string seule…) — sans coercion, le lint/step-check plante sur `.trim()`/`[0]`
// et la génération entière échoue alors que le contenu est exploitable.
function asString(v: unknown): string | undefined {
  if (typeof v === "string") return v.trim() ? v : undefined
  if (Array.isArray(v)) {
    const joined = v.filter((x) => typeof x === "string").join("\n")
    return joined.trim() ? joined : undefined
  }
  if (v && typeof v === "object") {
    try {
      const flat = Object.entries(v as Record<string, unknown>)
        .map(([k, val]) => `- ${k} : ${typeof val === "string" ? val : JSON.stringify(val)}`)
        .join("\n")
      return flat.trim() ? flat : undefined
    } catch {
      return undefined
    }
  }
  return undefined
}

function asStringArray(v: unknown): string[] | undefined {
  if (typeof v === "string") return v.trim() ? [v] : undefined
  if (Array.isArray(v)) {
    const arr = v.filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    return arr.length ? arr : undefined
  }
  return undefined
}

function sanitizeCheckConfig(checkType: "FILE_ASSERT" | "AI_REVIEW", raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const cfg = raw as Record<string, unknown>
  const out: Record<string, unknown> = {}
  const file = typeof cfg.file === "string" && cfg.file.trim() ? cfg.file.trim() : undefined
  if (file) out.file = file
  if (checkType === "AI_REVIEW") {
    const rubric = asString(cfg.rubric)
    if (rubric) out.rubric = rubric
    // le LLM émet parfois "0.7" en string — sans coercion le seuil retombait silencieusement à 0.6
    // Number("") === 0 — une string vide deviendrait un seuil 0 qui valide tout ; on l'exclut.
    const rawScore = typeof cfg.minScore === "string" && cfg.minScore.trim() ? Number(cfg.minScore) : typeof cfg.minScore === "number" ? cfg.minScore : undefined
    const minScore = typeof rawScore === "number" && Number.isFinite(rawScore) ? rawScore : undefined
    if (minScore !== undefined) out.minScore = minScore
  } else {
    const mustContain = asStringArray(cfg.mustContain)
    if (mustContain) out.mustContain = mustContain
    const jsonKeys = asStringArray(cfg.jsonKeys)
    if (jsonKeys) out.jsonKeys = jsonKeys
    // idem pour "true"/"false" en string
    if (typeof cfg.mustBeJson === "boolean") out.mustBeJson = cfg.mustBeJson
    else if (cfg.mustBeJson === "true") out.mustBeJson = true
    else if (cfg.mustBeJson === "false") out.mustBeJson = false
  }
  return Object.keys(out).length ? out : null
}

function normalizeProject(raw: GeneratedProject, input: ProjectGenInput): GeneratedProject {
  const steps = (Array.isArray(raw.steps) ? raw.steps : [])
    .sort((a, b) => a.order - b.order)
    .map((s, i) => {
      // Le LLM omet ou met souvent null dans checkType — inférence depuis le contenu :
      // un checkCommand non vide implique COMMAND, une rubrique AI_REVIEW, un fichier cible FILE_ASSERT.
      const validType = ["COMMAND", "FILE_ASSERT", "AI_REVIEW"].includes(s.checkType as string) ? s.checkType : null
      const cfg = (s.checkConfig ?? {}) as Record<string, unknown>
      const inferred = validType
        ?? (typeof s.checkCommand === "string" && s.checkCommand.trim() ? "COMMAND"
          : asString(cfg.rubric) ? "AI_REVIEW"
          : "FILE_ASSERT")
      const checkType = inferred as GeneratedStep["checkType"]
      return {
        order: i + 1,
        title: String(s.title ?? `Étape ${i + 1}`),
        why: String(s.why ?? ""),
        instructions: String(s.instructions ?? ""),
        expectedResult: String(s.expectedResult ?? ""),
        hint: s.hint ?? null,
        solution: null, // les solutions ne sont jamais générées — risque de fuite sans relecture humaine
        checkType,
        checkCommand: checkType === "COMMAND" ? s.checkCommand ?? null : null,
        checkFiles: checkType === "COMMAND" ? s.checkFiles ?? null : null,
        checkConfig: checkType !== "COMMAND" ? sanitizeCheckConfig(checkType, s.checkConfig) : null,
        isExercise: Boolean(s.isExercise),
      }
    })
  // Filet de sécurité fade : si aucune étape du dernier tiers n'est un exercice,
  // la dernière le devient — le lint bloquerait la publication sinon.
  if (steps.length >= 3 && !steps.slice(-1)[0].isExercise) {
    const lastCheckable = [...steps].reverse().find((s) => s.checkType)
    if (lastCheckable) lastCheckable.isExercise = true
  }
  const rawCode = typeof raw.code === "string" ? raw.code : ""
  const code = rawCode.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "projet-genere"
  return {
    code,
    // borné aux contraintes de l'API admin (120 chars) — sinon le brouillon devient impossible à sauvegarder dans l'éditeur
    // slice par code points : une coupe en plein surrogate pair produirait du UTF-8 invalide rejeté par Postgres
    title: [...String(raw.title ?? input.moduleTitle)].slice(0, 120).join(""),
    promise: String(raw.promise ?? ""),
    previewDescription: String(raw.previewDescription ?? ""),
    estimatedMinutes: Math.min(70, Math.max(20, Number(raw.estimatedMinutes) || 45)),
    environmentNotes: raw.environmentNotes ?? null,
    starterFiles: raw.starterFiles ?? null,
    steps,
  }
}

// Validation zod du brouillon persisté — partagée avec l'endpoint admin.
export const generatedProjectSchema = z.object({
  // Bornes volontairement larges : c'est la forme brute LLM qui est validée ici —
  // normalizeProject resserre ensuite (slug ≤ 40, durée 20-70, etc.). Un slug de
  // 45 chars doit être raccourci, pas faire échouer la génération entière.
  code: z.string().min(2).max(120),
  title: z.string().min(1).max(300),
  promise: z.string().min(1),
  previewDescription: z.string().nullish(),
  estimatedMinutes: z.number().int().min(1).max(600),
  environmentNotes: z.string().nullish(),
  starterFiles: z.record(z.string(), z.string()).nullish(),
  steps: z.array(z.object({
    order: z.number().int().min(1),
    title: z.string().min(1),
    why: z.string().default(""),
    instructions: z.string().min(1),
    expectedResult: z.string().default(""),
    hint: z.string().nullish(),
    solution: z.string().nullish(),
    checkType: z.enum(["COMMAND", "FILE_ASSERT", "AI_REVIEW"]).nullish(),
    checkCommand: z.string().nullish(),
    checkFiles: z.record(z.string(), z.string()).nullish(),
    checkConfig: z.record(z.string(), z.unknown()).nullish(),
    isExercise: z.boolean().default(false),
  })).min(1),
})

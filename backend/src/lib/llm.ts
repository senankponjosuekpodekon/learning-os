import OpenAI from "openai"
import { z } from "zod"
import { logger } from "./logger"
import { fetchWithRetry } from "./fetch-retry"

export type LLMProvider = "ollama" | "openai"

/** Langue de sortie souhaitée (alignée sur l'enum Prisma Language). */
export type LLMLang = "FR" | "EN"

const LANG_DIRECTIVE: Record<LLMLang, string> = {
  FR: "Langue de réponse : français.",
  EN: "Langue de réponse : anglais (English).",
}

const OLLAMA_URL = (process.env.OLLAMA_URL ?? "http://localhost:11434").replace(/\/$/, "")
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b"
const OLLAMA_CF_ID = process.env.OLLAMA_CF_ACCESS_CLIENT_ID ?? ""
const OLLAMA_CF_SECRET = process.env.OLLAMA_CF_ACCESS_CLIENT_SECRET ?? ""

const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? ""
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini"
// Permet de brancher n'importe quel endpoint OpenAI-compatible (Groq, Together, etc.)
// ex. OPENAI_BASE_URL=https://api.groq.com/openai/v1
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL ?? ""

// Provider primaire : OpenAI-compatible par défaut ; Ollama = fallback automatique.
// Mettre AI_PROVIDER=ollama pour forcer Ollama en primaire.
const DEFAULT_PROVIDER: LLMProvider = process.env.AI_PROVIDER === "ollama" ? "ollama" : "openai"

const openai = OPENAI_API_KEY
  ? new OpenAI({
      apiKey: OPENAI_API_KEY,
      ...(OPENAI_BASE_URL ? { baseURL: OPENAI_BASE_URL } : {}),
    })
  : null

/** Schéma JSON pour la sortie structurée (strict mode côté OpenAI-compatible, format côté Ollama). */
export type JsonSchemaSpec = {
  name: string
  /** JSON Schema de l'objet racine. Strict mode : tous les champs dans `required`, `additionalProperties: false`, optionnels via `type: ["...", "null"]`. */
  schema: Record<string, unknown>
  strict?: boolean
}

export type LLMGenerateOptions = {
  prompt: string
  system?: string
  temperature?: number
  maxTokens?: number
  provider?: LLMProvider
  /** Demande une réponse JSON (active response_format côté OpenAI-compatible, format=json côté Ollama). */
  json?: boolean
  /** Schéma de sortie structurée — garanti par décodage contraint quand le provider le supporte. */
  jsonSchema?: JsonSchemaSpec
  /** Langue de la réponse générée (défaut : français, langue des prompts). */
  lang?: LLMLang
  timeoutMs?: number
  /** Plafond primaire + fallback (défaut 80s, calibré pour un endpoint synchrone derrière proxy). */
  totalBudgetMs?: number
}

export type LLMResult = {
  text: string
  source: LLMProvider
}

function ollamaHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  // Ollama exposé derrière Cloudflare Access (Zero Trust) — Service Token requis.
  if (OLLAMA_CF_ID && OLLAMA_CF_SECRET) {
    headers["CF-Access-Client-Id"] = OLLAMA_CF_ID
    headers["CF-Access-Client-Secret"] = OLLAMA_CF_SECRET
  }
  return headers
}

async function generateWithOllama(opts: LLMGenerateOptions): Promise<string> {
  const res = await fetchWithRetry(
    `${OLLAMA_URL}/api/generate`,
    {
      method: "POST",
      headers: ollamaHeaders(),
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt: opts.prompt,
        ...(opts.system ? { system: opts.system } : {}),
        stream: false,
        // Ollama accepte "json" ou un JSON Schema complet dans `format` (structured outputs)
        ...(opts.jsonSchema ? { format: opts.jsonSchema.schema } : opts.json ? { format: "json" } : {}),
        options: {
          temperature: opts.temperature ?? 0.6,
          num_predict: opts.maxTokens ?? 800,
        },
      }),
      // Ollama distant (CPU) : cold start du modèle peut dépasser 60 s — timeout large par défaut.
      signal: AbortSignal.timeout(opts.timeoutMs ?? 120_000),
    },
    { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
  )
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`)
  const data = (await res.json()) as { response?: string }
  return (data.response ?? "").trim()
}

function isClientError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { status?: number }).status === 400
}

async function generateWithOpenAI(opts: LLMGenerateOptions): Promise<string> {
  if (!openai) throw new Error("OPENAI_API_KEY manquante")

  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = []
  if (opts.system) messages.push({ role: "system", content: opts.system })
  messages.push({ role: "user", content: opts.prompt })

  const base = {
    model: OPENAI_MODEL,
    messages,
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.maxTokens ?? 800,
  }
  // maxRetries borné : le timeout du SDK est par tentative — 3 tentatives × 120s
  // dépasseraient le budget total des jobs async et retarderaient le fallback provider.
  const requestOpts = { timeout: opts.timeoutMs ?? 30_000, maxRetries: 1 }

  const strictFormat = opts.jsonSchema
    ? ({
        type: "json_schema" as const,
        json_schema: {
          name: opts.jsonSchema.name,
          strict: opts.jsonSchema.strict ?? true,
          schema: opts.jsonSchema.schema,
        },
      })
    : undefined

  try {
    const res = await openai.chat.completions.create(
      { ...base, ...(strictFormat ? { response_format: strictFormat } : opts.json ? { response_format: { type: "json_object" as const } } : {}) },
      requestOpts
    )
    return res.choices[0]?.message?.content?.trim() ?? ""
  } catch (err) {
    // json_schema strict non supporté par ce modèle/endpoint → dégrade en json_object
    if (strictFormat && isClientError(err)) {
      logger.warn("[LLM] json_schema refusé (400), dégradation en json_object", { model: OPENAI_MODEL })
      const res = await openai.chat.completions.create(
        { ...base, response_format: { type: "json_object" as const } },
        requestOpts
      )
      return res.choices[0]?.message?.content?.trim() ?? ""
    }
    throw err
  }
}

/**
 * Génère du texte via le provider demandé (ou AI_PROVIDER par défaut),
 * avec bascule automatique sur l'autre provider en cas d'échec.
 */
// Budget total primaire + fallback : une chaîne primaire timeout (120s Ollama)
// + fallback (30s) dépasserait le timeout proxy (~100s Render) → 504 alors que
// le travail LLM continue et est facturé. On plafonne à 80s au total.
const TOTAL_LLM_BUDGET_MS = 80_000

export async function llmGenerate(opts: LLMGenerateOptions): Promise<LLMResult> {
  const primary = opts.provider ?? DEFAULT_PROVIDER
  const secondary: LLMProvider = primary === "ollama" ? "openai" : "ollama"

  // Injecte la directive de langue dans le system prompt si demandée
  const effective: LLMGenerateOptions = opts.lang
    ? { ...opts, system: [opts.system, LANG_DIRECTIVE[opts.lang]].filter(Boolean).join("\n") }
    : opts

  // Le plafond de 80s protège les endpoints synchrones derrière un proxy (~100s).
  // Les traitements asynchrones (jobs de génération) n'ont pas cette contrainte
  // et passent un budget plus large — une génération de guided project complet
  // dépasse souvent 80s sur Groq.
  const deadline = Date.now() + (opts.totalBudgetMs ?? TOTAL_LLM_BUDGET_MS)
  const budgeted = (base: LLMGenerateOptions): LLMGenerateOptions => {
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new Error("Budget LLM écoulé (primaire + fallback).")
    return { ...base, timeoutMs: Math.min(base.timeoutMs ?? remaining, remaining) }
  }

  const run = (p: LLMProvider) => (p === "ollama" ? generateWithOllama(budgeted(effective)) : generateWithOpenAI(budgeted(effective)))

  try {
    return { text: await run(primary), source: primary }
  } catch (err) {
    logger.warn("[LLM] provider primaire en échec, tentative fallback", {
      provider: primary,
      error: err instanceof Error ? err.message : String(err),
    })
    const text = await run(secondary)
    return { text, source: secondary }
  }
}

/** Extrait le premier objet JSON d'une réponse brute (tolère le texte parasite). */
export function cleanJson(raw: string): string {
  const match = raw.match(/\{[\s\S]*\}/)
  return match ? match[0] : raw
}

/**
 * Génère une réponse JSON parsée (et validée si un schéma zod est fourni).
 * Lance une erreur si le JSON est invalide ou ne satisfait pas le schéma.
 */
export async function llmGenerateJson<T>(
  opts: LLMGenerateOptions & { schema?: z.ZodType<T> }
): Promise<{ data: T; source: LLMProvider }> {
  const { text, source } = await llmGenerate({ ...opts, json: true })
  const parsed = JSON.parse(cleanJson(text)) as unknown
  const data = opts.schema ? opts.schema.parse(parsed) : (parsed as T)
  return { data, source }
}

/** Helper : construit un JsonSchemaSpec strict-compatible (tous champs requis, additionalProperties: false). */
export function jsonSchemaSpec(name: string, schema: Record<string, unknown>): JsonSchemaSpec {
  return { name, schema, strict: true }
}

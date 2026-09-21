import { db } from "./db"
import { logger } from "./logger"

// Registre des prompts IA éditables par l'admin. La clé identifie le point d'usage ;
// la valeur par défaut est le prompt hardcodé dans la route (fallback si pas d'override).
export const PROMPT_KEYS = [
  "document_review",
  "interview.questions",
  "interview.score",
  "career_studio.tasks",
  "career_studio.skills",
  "career_studio.statement",
  "career_studio.paths",
] as const

export type PromptKey = (typeof PROMPT_KEYS)[number]

/**
 * Retourne le prompt effectif pour une clé : override admin en DB si présent,
 * sinon le fallback hardcodé (déjà interpolé par l'appelant).
 * Dans un override, les placeholders {{var}} sont remplacés par `vars`.
 */
export async function getPrompt(
  key: PromptKey,
  fallback: string,
  vars: Record<string, string> = {},
): Promise<string> {
  try {
    const override = await db.promptOverride.findUnique({ where: { key } })
    if (!override) return fallback
    return override.prompt.replace(/\{\{(\w+)\}\}/g, (_match: string, name: string) => vars[name] ?? "")
  } catch (err) {
    // En cas d'erreur DB on ne bloque pas la feature IA — fallback silencieux.
    logger.warn("[PROMPTS] override lookup failed, using fallback", {
      key,
      error: err instanceof Error ? err.message : String(err),
    })
    return fallback
  }
}

import { db } from "./db"
import { logger } from "./logger"

export type AiTool = "document_review" | "interview" | "career_studio"

// Quota mensuel par outil pour les utilisateurs sans enrollment actif (freemium).
const FREE_MONTHLY_LIMIT = 3

export type QuotaResult = {
  allowed: boolean
  remaining: number | null // null = illimité (enrolled)
  limit: number | null
}

/**
 * Vérifie le quota IA d'un utilisateur et enregistre l'usage si autorisé.
 * - Enrollment actif → illimité (apprenant payant).
 * - Sinon → FREE_MONTHLY_LIMIT usages par outil et par mois calendaire.
 */
export async function consumeAiQuota(userId: string, tool: AiTool): Promise<QuotaResult> {
  const enrollment = await db.enrollment.findFirst({
    where: { userId, isActive: true },
    select: { id: true },
  })
  if (enrollment) {
    return { allowed: true, remaining: null, limit: null }
  }

  const monthStart = new Date()
  monthStart.setUTCDate(1)
  monthStart.setUTCHours(0, 0, 0, 0)

  const used = await db.aiUsageEvent.count({
    where: { userId, tool, createdAt: { gte: monthStart } },
  })

  if (used >= FREE_MONTHLY_LIMIT) {
    // Event analytics : mesure la friction freemium (combien d'utilisateurs butent sur le quota).
    logger.info("[AI_QUOTA_BLOCKED]", { userId, tool, used, limit: FREE_MONTHLY_LIMIT })
    return { allowed: false, remaining: 0, limit: FREE_MONTHLY_LIMIT }
  }

  await db.aiUsageEvent.create({ data: { userId, tool } })
  return { allowed: true, remaining: FREE_MONTHLY_LIMIT - used - 1, limit: FREE_MONTHLY_LIMIT }
}

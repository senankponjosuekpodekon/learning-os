import { db } from "./db"
import { logger } from "./logger"

export type AiTool = "document_review" | "interview" | "career_studio" | "ai_review" | "interview_score"

// Quota mensuel par outil pour les utilisateurs sans enrollment actif (freemium).
const FREE_MONTHLY_LIMIT = 3

// Plafond journalier par outil MÊME pour les inscrits — un compte payant ne
// doit pas pouvoir vider le budget LLM (abus, script, token fuité).
const ENROLLED_DAILY_LIMIT = 50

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
    // Inscrit : quota mensuel illimité mais plafond journalier anti-abus.
    const dayStart = new Date()
    dayStart.setUTCHours(0, 0, 0, 0)
    const usedToday = await db.aiUsageEvent.count({
      where: { userId, tool, createdAt: { gte: dayStart } },
    })
    if (usedToday >= ENROLLED_DAILY_LIMIT) {
      logger.warn("[AI_QUOTA_DAILY_CAP]", { userId, tool, usedToday, limit: ENROLLED_DAILY_LIMIT })
      return { allowed: false, remaining: 0, limit: ENROLLED_DAILY_LIMIT }
    }
    await db.aiUsageEvent.create({ data: { userId, tool } })
    return { allowed: true, remaining: ENROLLED_DAILY_LIMIT - usedToday - 1, limit: ENROLLED_DAILY_LIMIT }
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

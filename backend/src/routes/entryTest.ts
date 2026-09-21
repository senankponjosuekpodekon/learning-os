import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

const submitSchema = z.object({
  logic: z.number().optional(),
  problem: z.number().optional(),
  attention: z.number().optional(),
  motivation: z.number().optional(),
})

router.post("/submit", authMiddleware, async (req, res) => {
  try {
    const parsed = submitSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides" })
      return
    }

    const { logic, problem, attention, motivation } = parsed.data
    const total = ((logic ?? 0) + (problem ?? 0) + (attention ?? 0) + (motivation ?? 0)) / 4
    const placement = total >= 80 ? "ADVANCED" : total >= 55 ? "INTERMEDIATE" : "BEGINNER"

    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user?.userId, isActive: true },
      include: { track: true },
    })

    // Sauvegarde toujours — trackId null si pas encore d'enrollment
    // (le test précède le paiement ; lié à la track au webhook Stripe).
    if (req.user) {
      await db.entryTest.create({
        data: {
          userId: req.user.userId,
          trackId: enrollment?.trackId ?? null,
          status: "COMPLETED",
          logicScore: logic ?? null,
          problemScore: problem ?? null,
          attentionScore: attention ?? null,
          motivationScore: motivation ?? null,
          totalScore: total,
          placementLevel: placement,
          completedAt: new Date(),
        },
      })
    }

    res.json({ success: true, placement, total, hasEnrollment: !!enrollment })
  } catch (err) {
    logger.error("[entry-test] submit failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

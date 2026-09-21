import { Router } from "express"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { getRecommendations } from "../lib/ai"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  try {
    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user!.userId, isActive: true },
      include: {
        track: { select: { name: true } },
        moduleProgresses: {
          where: { status: { in: ["FAILED", "IN_PROGRESS"] } },
          include: { module: { select: { code: true, title: true } } },
          orderBy: { completedAt: "desc" },
          take: 3,
        },
      },
    })

    if (!enrollment) {
      res.status(404).json({ error: "Aucune inscription active." })
      return
    }

    const completedCount = await db.moduleProgress.count({
      where: { enrollmentId: enrollment.id, status: { in: ["COMPLETED", "VALIDATED"] } },
    })

    const failed = enrollment.moduleProgresses.filter((p) => p.status === "FAILED").map((p) => `${p.module.code} - ${p.module.title}`)
    const inProgress = enrollment.moduleProgresses.filter((p) => p.status === "IN_PROGRESS").map((p) => `${p.module.code} - ${p.module.title}`)

    const prompt = `L'apprenant suit le parcours "${enrollment.track.name}". Il a validé ${completedCount} modules. Modules en cours : ${inProgress.join(", ") || "aucun"}. Modules échoués récemment : ${failed.join(", ") || "aucun"}. Quels conseils ou recommandations lui donner pour avancer ?`

    const learner = await db.user.findUnique({ where: { id: req.user!.userId }, select: { language: true } })
    const recommendation = await getRecommendations(prompt, learner?.language)

    res.json({
      track: enrollment.track.name,
      completedCount,
      inProgress,
      failed,
      recommendation,
    })
  } catch (err) {
    logger.error("[RECOMMENDATIONS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

import { Router } from "express"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  try {
    const user = await db.user.findUnique({
      where: { id: req.user?.userId },
      include: {
        enrollments: {
          where: { isActive: true },
          include: {
            track: { include: { domain: true } },
            gpa: true,
            seriousnessScore: true,
            moduleProgresses: {
              include: { module: true },
              orderBy: { module: { order: "asc" } },
              take: 8,
            },
          },
          take: 1,
        },
        promoMembers: {
          include: {
            promo: { include: { _count: { select: { members: true } } } },
          },
          take: 1,
        },
      },
    })

    if (!user) {
      res.status(404).json({ error: "User not found" })
      return
    }

    res.json({ user })
  } catch (err) {
    logger.error("[dashboard] failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

export default router

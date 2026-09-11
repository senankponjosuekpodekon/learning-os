import { Router } from "express"
import { db } from "../lib/db"
import { logger } from "../lib/logger"

const router = Router()

router.get("/profile/:userId", async (req, res) => {
  try {
    const user = await db.user.findUnique({
      where: { id: req.params.userId },
      include: {
        certificates: true,
        enrollments: {
          where: { isActive: true },
          include: {
            track: { include: { domain: true } },
            gpa: true,
            seriousnessScore: true,
            moduleProgresses: {
              where: { status: "COMPLETED" },
              include: { module: { include: { skills: true } } },
            },
          },
        },
      },
    })

    if (!user) {
      res.status(404).json({ error: "Profil introuvable." })
      return
    }

    res.json({ user })
  } catch (err) {
    logger.error("[public] profile failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

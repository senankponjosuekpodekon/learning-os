import { Router } from "express"
import { db } from "../lib/db"
import { logger } from "../lib/logger"

const router = Router()

router.get("/domains", async (_req, res) => {
  try {
    const domains = await db.domain.findMany({
      where: { isActive: true },
      include: {
        tracks: {
          where: { isPublished: true },
          include: { _count: { select: { levels: true } } },
          orderBy: { createdAt: "asc" },
        },
        marketSkills: {
          where: { horizon: "NOW" },
          orderBy: { demandScore: "desc" },
          take: 4,
        },
      },
      orderBy: { createdAt: "asc" },
    })

    res.json({ domains })
  } catch (err) {
    logger.error("[catalog] domains failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

export default router

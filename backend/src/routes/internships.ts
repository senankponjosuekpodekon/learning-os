import { Router } from "express"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  try {
    const internships = await db.internship.findMany({
      where: { userId: req.user!.userId },
      include: {
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    })
    res.json({ internships })
  } catch (err) {
    logger.error("[INTERNSHIPS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

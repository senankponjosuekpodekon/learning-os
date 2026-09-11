import { Router } from "express"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  try {
    const companies = await db.company.findMany({
      where: { isPartner: true },
      include: {
        jobOffers: {
          where: { status: "OPEN" },
          select: { id: true, title: true, minGpa: true, minSeriousness: true, location: true, contractType: true },
        },
      },
      orderBy: { name: "asc" },
    })
    res.json({ companies })
  } catch (err) {
    logger.error("[COMPANIES_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id/offers", authMiddleware, async (req, res) => {
  try {
    const offers = await db.jobOffer.findMany({
      where: { companyId: req.params.id, status: "OPEN" },
      orderBy: { createdAt: "desc" },
    })
    res.json({ offers })
  } catch (err) {
    logger.error("[COMPANY_OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

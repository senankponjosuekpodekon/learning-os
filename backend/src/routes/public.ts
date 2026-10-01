import { Router } from "express"
import { db } from "../lib/db"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"

const router = Router()

// Endpoint public : rate-limit par IP — les profils exposent nom, ville, GPA
// et compétences ; on limite le scraping/enumeration en masse.
router.get("/profile/:userId", async (req, res) => {
  try {
    const ip = typeof req.headers["x-forwarded-for"] === "string"
      ? req.headers["x-forwarded-for"].split(",")[0]?.trim() ?? "unknown"
      : "unknown"
    const limiter = await hitRateLimit({ identifier: `public-profile:${ip}`, limit: 60, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de requêtes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const user = await db.user.findUnique({
      where: { id: req.params.userId, isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        name: true,
        currentJob: true,
        city: true,
        role: true,
        certificates: { orderBy: { issuedAt: "desc" }, take: 100 },
        enrollments: {
          where: { isActive: true },
          include: {
            track: { include: { domain: true } },
            gpa: true,
            seriousnessScore: true,
            moduleProgresses: {
              where: { status: "COMPLETED" },
              include: { module: { include: { skills: true } } },
              take: 200,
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

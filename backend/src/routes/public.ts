import { Router } from "express"
import { db } from "../lib/db"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"
import { clientIp } from "../lib/client-ip"

const router = Router()

// Endpoint public : rate-limit par IP — les profils exposent nom, ville, GPA
// et compétences ; on limite le scraping/enumeration en masse.
router.get("/profile/:userId", async (req, res) => {
  try {
    const ip = clientIp(req)
    const limiter = await hitRateLimit({ identifier: `public-profile:${ip}`, limit: 60, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de requêtes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    // Uniquement les profils dont l'apprenant a accepté la publication, et uniquement les champs affichés.
    const user = await db.user.findFirst({
      where: { id: req.params.userId, isActive: true, isPublicProfile: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        name: true,
        currentJob: true,
        city: true,
        certificates: {
          orderBy: { issuedAt: "desc" },
          take: 100,
          select: { id: true, trackId: true, finalGpa: true, issuedAt: true, certificateUrl: true, verificationCode: true },
        },
        enrollments: {
          where: { isActive: true },
          select: {
            track: { select: { name: true, domain: { select: { name: true } } } },
            gpa: { select: { currentGpa: true } },
            seriousnessScore: { select: { total: true } },
            moduleProgresses: {
              where: { status: "COMPLETED" },
              take: 200,
              select: {
                id: true,
                lastScore: true,
                module: { select: { title: true, code: true, skills: { select: { name: true } } } },
              },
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

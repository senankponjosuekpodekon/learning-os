import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

const onboardingSchema = z.object({
  goal: z.string().optional(),
  sector: z.string().optional(),
  hoursPerWeek: z.string().optional(),
  schedule: z.string().optional(),
  level: z.string().optional(),
  stack: z.string().optional(),
})

// Réponses du wizard d'onboarding — sauvegardées sur le profil pour
// recommandation de track et personnalisation.
router.post("/onboarding", authMiddleware, async (req, res) => {
  try {
    const parsed = onboardingSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides" })
      return
    }

    const { hoursPerWeek, ...rest } = parsed.data
    const weeklyHours = hoursPerWeek ? parseInt(hoursPerWeek, 10) : undefined

    await db.user.update({
      where: { id: req.user!.userId },
      data: {
        onboardingData: parsed.data,
        ...(weeklyHours && !isNaN(weeklyHours) ? { weeklyHours } : {}),
      },
    })

    res.json({ success: true })
  } catch (err) {
    logger.error("[users] onboarding failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

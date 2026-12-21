import { Router } from "express"
import { db } from "../lib/db"
import { logger } from "../lib/logger"
import { authMiddleware } from "../middleware/auth"
import { z } from "zod"

const router = Router()

const adminRoles = new Set(["ADMIN", "SUPER_ADMIN"])

const createSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().optional().nullable(),
  website: z.string().url().optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  isPartner: z.boolean().optional(),
})

const updateSchema = createSchema.partial()

router.get("/", async (req, res) => {
  try {
    const companies = await db.company.findMany({
      where: { isPartner: true },
      include: {
        jobOffers: {
          where: { status: "OPEN" },
          select: { id: true, title: true, minGpa: true, minSeriousness: true, location: true, contractType: true },
          take: 20,
        },
      },
      orderBy: { name: "asc" },
      take: 200,
    })
    res.json({ companies })
  } catch (err) {
    logger.error("[COMPANIES_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id", async (req, res) => {
  try {
    const company = await db.company.findUnique({
      where: { id: req.params.id },
      include: {
        jobOffers: {
          where: { status: "OPEN" },
          orderBy: { createdAt: "desc" },
          take: 100,
        },
      },
    })
    if (!company) {
      res.status(404).json({ error: "Entreprise non trouvée." })
      return
    }
    res.json({ company })
  } catch (err) {
    logger.error("[COMPANY_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/", authMiddleware, async (req, res) => {
  try {
    if (!adminRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const company = await db.company.create({ data: parsed.data })
    res.status(201).json({ company })
  } catch (err) {
    logger.error("[COMPANY_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    // Un recruteur ne peut modifier que SA propre entreprise.
    if (!adminRoles.has(req.user!.role)) {
      const me = req.user!.role === "RECRUITER"
        ? await db.user.findUnique({ where: { id: req.user!.userId }, select: { companyId: true } })
        : null
      if (!me?.companyId || me.companyId !== req.params.id) {
        res.status(403).json({ error: "Accès interdit." })
        return
      }
    }

    const parsed = updateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const company = await db.company.update({
      where: { id: req.params.id },
      data: parsed.data,
    })
    res.json({ company })
  } catch (err) {
    logger.error("[COMPANY_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    if (!adminRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    await db.company.delete({ where: { id: req.params.id } })
    res.status(204).send()
  } catch (err) {
    logger.error("[COMPANY_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id/offers", async (req, res) => {
  try {
    const offers = await db.jobOffer.findMany({
      where: { companyId: req.params.id, status: "OPEN" },
      orderBy: { createdAt: "desc" },
      take: 100,
    })
    res.json({ offers })
  } catch (err) {
    logger.error("[COMPANY_OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

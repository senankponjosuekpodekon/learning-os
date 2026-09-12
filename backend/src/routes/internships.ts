import { Router } from "express"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { z } from "zod"

const router = Router()

const managerRoles = new Set(["ADMIN", "SUPER_ADMIN", "RECRUITER"])

const allowedStatuses = ["PENDING", "ACCEPTED", "ONGOING", "COMPLETED", "CANCELLED"] as const

const createSchema = z.object({
  userId: z.string().min(1),
  companyId: z.string().min(1),
  jobOfferId: z.string().optional().nullable(),
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  status: z.enum(allowedStatuses).optional(),
})

const updateSchema = z.object({
  startDate: z.string().datetime().optional().nullable(),
  endDate: z.string().datetime().optional().nullable(),
  status: z.enum(allowedStatuses).optional(),
})

function canManage(user: { userId: string; role: string }, internship?: { userId?: string }) {
  if (managerRoles.has(user.role)) return true
  if (internship && internship.userId === user.userId) return true
  return false
}

router.get("/", authMiddleware, async (req, res) => {
  try {
    const where = managerRoles.has(req.user!.role) ? {} : { userId: req.user!.userId }
    const internships = await db.internship.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, firstName: true, email: true } },
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    })
    res.json({ internships })
  } catch (err) {
    logger.error("[INTERNSHIPS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/", authMiddleware, async (req, res) => {
  try {
    if (!managerRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(", ") })
      return
    }

    const { startDate, endDate, ...rest } = parsed.data
    const internship = await db.internship.create({
      data: {
        ...rest,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
      },
      include: {
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
    })
    res.status(201).json({ internship })
  } catch (err) {
    logger.error("[INTERNSHIP_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const existing = await db.internship.findUnique({
      where: { id: req.params.id },
      select: { userId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }
    if (!canManage(req.user!, existing)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = updateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(", ") })
      return
    }

    const { startDate, endDate, ...rest } = parsed.data
    const internship = await db.internship.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
      },
      include: {
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
    })
    res.json({ internship })
  } catch (err) {
    logger.error("[INTERNSHIP_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const agreementSchema = z.object({
  agreementUrl: z.string().url(),
  supervisorName: z.string().optional().nullable(),
  supervisorEmail: z.string().email().optional().nullable(),
})

router.patch("/:id/agreement", authMiddleware, async (req, res) => {
  try {
    const existing = await db.internship.findUnique({
      where: { id: req.params.id },
      select: { userId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }
    if (existing.userId !== req.user!.userId && !managerRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = agreementSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(", ") })
      return
    }

    const internship = await db.internship.update({
      where: { id: req.params.id },
      data: {
        agreementUrl: parsed.data.agreementUrl,
        supervisorName: parsed.data.supervisorName?.trim() ?? null,
        supervisorEmail: parsed.data.supervisorEmail?.trim() ?? null,
      },
      include: {
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
    })
    res.json({ internship })
  } catch (err) {
    logger.error("[INTERNSHIP_AGREEMENT]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/:id/validate", authMiddleware, async (req, res) => {
  try {
    if (!["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"].includes(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }
    const existing = await db.internship.findUnique({
      where: { id: req.params.id },
      select: { id: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }

    const internship = await db.internship.update({
      where: { id: req.params.id },
      data: {
        status: "ONGOING",
        validatedAt: new Date(),
        validatedById: req.user!.userId,
      },
      include: {
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
    })
    res.json({ internship })
  } catch (err) {
    logger.error("[INTERNSHIP_VALIDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const existing = await db.internship.findUnique({
      where: { id: req.params.id },
      select: { userId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }
    if (!managerRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    await db.internship.delete({ where: { id: req.params.id } })
    res.status(204).send()
  } catch (err) {
    logger.error("[INTERNSHIP_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

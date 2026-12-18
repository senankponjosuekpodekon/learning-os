import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { isAdmin } from "../lib/roles"
import { audit } from "../lib/audit"

const router = Router()

const allowedStatuses = ["PENDING", "ACCEPTED", "ONGOING", "COMPLETED", "CANCELLED"] as const

const createSchema = z.object({
  userId: z.string().min(1),
  companyId: z.string().min(1).optional(),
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

// Périmètre de gestion : un admin voit tout, un recruteur uniquement les stages de SON entreprise.
type Scope = { kind: "admin" } | { kind: "recruiter"; companyId: string }

async function getManagerScope(user: { userId: string; role: string }): Promise<Scope | null> {
  if (isAdmin(user.role)) return { kind: "admin" }
  if (user.role !== "RECRUITER") return null
  const row = await db.user.findUnique({ where: { id: user.userId }, select: { companyId: true } })
  return row?.companyId ? { kind: "recruiter", companyId: row.companyId } : null
}

function scopeAllows(scope: Scope, internship: { companyId: string }): boolean {
  return scope.kind === "admin" || scope.companyId === internship.companyId
}

const include = {
  company: { select: { id: true, name: true } },
  jobOffer: { select: { id: true, title: true } },
} as const

router.get("/", authMiddleware, async (req, res) => {
  try {
    const scope = await getManagerScope(req.user!)
    const where = scope ? (scope.kind === "admin" ? {} : { companyId: scope.companyId }) : { userId: req.user!.userId }
    const internships = await db.internship.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, firstName: true, email: true } },
        ...include,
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
    const scope = await getManagerScope(req.user!)
    if (!scope) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(", ") })
      return
    }

    const { startDate, endDate, companyId: requestedCompanyId, ...rest } = parsed.data
    // Un recruteur ne peut créer un stage que pour sa propre entreprise.
    const companyId = scope.kind === "recruiter" ? scope.companyId : requestedCompanyId
    if (!companyId) {
      res.status(400).json({ error: "companyId requis." })
      return
    }

    const internship = await db.internship.create({
      data: {
        ...rest,
        companyId,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
      },
      include,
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
      select: { userId: true, companyId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }

    const scope = await getManagerScope(req.user!)
    const isManager = scope ? scopeAllows(scope, existing) : false
    const isOwner = existing.userId === req.user!.userId
    if (!isManager && !isOwner) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = updateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(", ") })
      return
    }

    // Le statut est décidé par l'entreprise / l'administration (et /validate) : le stagiaire ne peut pas
    // se déclarer lui-même « en cours » ou « terminé ».
    if (!isManager && parsed.data.status !== undefined) {
      res.status(403).json({ error: "Le statut du stage ne peut pas être modifié par le stagiaire." })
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
      include,
    })

    res.json({ internship })
  } catch (err) {
    logger.error("[INTERNSHIP_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const agreementSchema = z.object({
  agreementUrl: z.string().url().max(2000).refine((u) => /^https?:\/\//i.test(u), "L'URL doit commencer par http(s)://"),
  supervisorName: z.string().max(200).optional().nullable(),
  supervisorEmail: z.string().email().optional().nullable(),
})

router.patch("/:id/agreement", authMiddleware, async (req, res) => {
  try {
    const existing = await db.internship.findUnique({
      where: { id: req.params.id },
      select: { userId: true, companyId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }

    const scope = await getManagerScope(req.user!)
    const isManager = scope ? scopeAllows(scope, existing) : false
    if (existing.userId !== req.user!.userId && !isManager) {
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
      include,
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
      include,
    })

    audit(req, "internship.validated", { id: req.params.id })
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
      select: { userId: true, companyId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Stage non trouvé." })
      return
    }

    const scope = await getManagerScope(req.user!)
    if (!scope || !scopeAllows(scope, existing)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    audit(req, "internship.deleted", { id: req.params.id })
    await db.internship.delete({ where: { id: req.params.id } })
    res.status(204).send()
  } catch (err) {
    logger.error("[INTERNSHIP_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

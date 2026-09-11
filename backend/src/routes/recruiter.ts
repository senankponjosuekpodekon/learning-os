import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { isAdmin } from "../lib/roles"

const router = Router()

const allowedOfferStatuses = ["OPEN", "CLOSED", "PAUSED"]
const allowedApplicationStatuses = ["PENDING", "REVIEWING", "ACCEPTED", "REJECTED", "WITHDRAWN"]

type RecruiterContext =
  | { companyId: string; isAdmin: false }
  | { companyId: string | null; isAdmin: true }

async function getRecruiterContext(userId: string): Promise<RecruiterContext | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true, companyId: true } })
  if (!user) return null
  if (isAdmin(user.role)) return { companyId: user.companyId ?? null, isAdmin: true }
  if (user.role !== "RECRUITER" || !user.companyId) return null
  return { companyId: user.companyId, isAdmin: false }
}

router.use(authMiddleware)

router.get("/offers", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const offers = await db.jobOffer.findMany({
      where: ctx.isAdmin ? {} : { companyId: ctx.companyId },
      include: { _count: { select: { applications: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    })
    res.json({ offers })
  } catch (err) {
    logger.error("[RECRUITER_OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const offerCreateSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  requirements: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  contractType: z.string().optional().nullable(),
  durationMonths: z.number().optional().nullable(),
  minGpa: z.number().optional().nullable(),
  minSeriousness: z.number().optional().nullable(),
  companyId: z.string().optional().nullable(),
})

router.post("/offers", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const { companyId: userCompanyId, isAdmin } = ctx
    const parsed = offerCreateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Titre et description requis." })
      return
    }
    const body = parsed.data
    const companyId = isAdmin ? (body.companyId ?? userCompanyId) : userCompanyId
    if (!companyId) {
      res.status(400).json({ error: "companyId requis." })
      return
    }
    const offer = await db.jobOffer.create({
      data: {
        companyId,
        title: body.title.trim(),
        description: body.description.trim(),
        requirements: body.requirements?.trim() ?? null,
        location: body.location?.trim() ?? null,
        contractType: body.contractType?.trim() ?? null,
        durationMonths: body.durationMonths ?? null,
        minGpa: body.minGpa ?? null,
        minSeriousness: body.minSeriousness ?? null,
        status: "OPEN",
      },
    })
    res.status(201).json({ offer })
  } catch (err) {
    logger.error("[RECRUITER_OFFERS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/offers/:id", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const offer = await db.jobOffer.findFirst({
      where: { id: req.params.id, ...(ctx.isAdmin ? {} : { companyId: ctx.companyId }) },
      include: {
        applications: {
          orderBy: { appliedAt: "desc" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                firstName: true,
                lastName: true,
                email: true,
                enrollments: {
                  where: { isActive: true },
                  include: { gpa: true, seriousnessScore: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    })
    if (!offer) {
      res.status(404).json({ error: "Offre introuvable." })
      return
    }
    res.json({ offer })
  } catch (err) {
    logger.error("[RECRUITER_OFFER_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const offerUpdateSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  requirements: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  contractType: z.string().nullable().optional(),
  durationMonths: z.number().nullable().optional(),
  minGpa: z.number().nullable().optional(),
  minSeriousness: z.number().nullable().optional(),
  status: z.string().optional(),
})

router.patch("/offers/:id", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const parsed = offerUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const body = parsed.data
    if (body.status && !allowedOfferStatuses.includes(body.status)) {
      res.status(400).json({ error: "Statut invalide." })
      return
    }
    const existing = await db.jobOffer.findFirst({ where: { id: req.params.id, ...(ctx.isAdmin ? {} : { companyId: ctx.companyId }) } })
    if (!existing) {
      res.status(404).json({ error: "Offre introuvable." })
      return
    }
    const offer = await db.jobOffer.update({
      where: { id: req.params.id },
      data: {
        title: body.title?.trim() ?? undefined,
        description: body.description?.trim() ?? undefined,
        requirements: body.requirements !== undefined ? (body.requirements?.trim() ?? null) : undefined,
        location: body.location !== undefined ? (body.location?.trim() ?? null) : undefined,
        contractType: body.contractType !== undefined ? (body.contractType?.trim() ?? null) : undefined,
        durationMonths: body.durationMonths !== undefined ? body.durationMonths : undefined,
        minGpa: body.minGpa !== undefined ? body.minGpa : undefined,
        minSeriousness: body.minSeriousness !== undefined ? body.minSeriousness : undefined,
        status: body.status ?? undefined,
      },
    })
    res.json({ offer })
  } catch (err) {
    logger.error("[RECRUITER_OFFER_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/offers/:id", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const existing = await db.jobOffer.findFirst({ where: { id: req.params.id, ...(ctx.isAdmin ? {} : { companyId: ctx.companyId }) } })
    if (!existing) {
      res.status(404).json({ error: "Offre introuvable." })
      return
    }
    await db.jobOffer.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[RECRUITER_OFFER_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/applications", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const applications = await db.jobApplication.findMany({
      where: ctx.isAdmin ? {} : { jobOffer: { companyId: ctx.companyId } },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            firstName: true,
            lastName: true,
            email: true,
            enrollments: {
              where: { isActive: true },
              include: { gpa: true, seriousnessScore: true },
              take: 1,
            },
          },
        },
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { appliedAt: "desc" },
      take: 200,
    })
    res.json({ applications })
  } catch (err) {
    logger.error("[RECRUITER_APPLICATIONS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const applicationPatchSchema = z.object({
  status: z.string(),
  recruiterNotes: z.string().nullable().optional(),
})

router.patch("/applications/:id", async (req, res) => {
  try {
    const ctx = await getRecruiterContext(req.user!.userId)
    if (!ctx) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }
    const parsed = applicationPatchSchema.safeParse(req.body)
    if (!parsed.success || !allowedApplicationStatuses.includes(parsed.data.status)) {
      res.status(400).json({ error: "Statut invalide." })
      return
    }
    const existing = await db.jobApplication.findFirst({
      where: { id: req.params.id, ...(ctx.isAdmin ? {} : { jobOffer: { companyId: ctx.companyId } }) },
    })
    if (!existing) {
      res.status(404).json({ error: "Candidature introuvable." })
      return
    }
    const application = await db.jobApplication.update({
      where: { id: req.params.id },
      data: {
        status: parsed.data.status as "PENDING" | "REVIEWING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN",
        recruiterNotes: parsed.data.recruiterNotes !== undefined ? (parsed.data.recruiterNotes?.trim() ?? null) : undefined,
      },
    })
    res.json({ application })
  } catch (err) {
    logger.error("[RECRUITER_APPLICATION_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

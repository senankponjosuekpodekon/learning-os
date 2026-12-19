import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware, invalidateUserState } from "../middleware/auth"
import { logger } from "../lib/logger"
import { notifyPromoMembers, notifyUser } from "../lib/notify-promo"
import { audit } from "../lib/audit"

const router = Router()

const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"]

router.use(authMiddleware)

router.use((req, res, next) => {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  next()
})

// Double authentification obligatoire pour les admins quand REQUIRE_2FA_FOR_ADMINS=true
// (activer seulement après que chaque admin a configuré son TOTP, sinon verrouillage).
router.use(async (req, res, next) => {
  if (process.env.REQUIRE_2FA_FOR_ADMINS !== "true") {
    next()
    return
  }
  try {
    const u = await db.user.findUnique({ where: { id: req.user!.userId }, select: { totpEnabledAt: true } })
    if (!u?.totpEnabledAt) {
      res.status(403).json({ error: "Active la double authentification pour accéder à l'administration.", code: "2fa_required" })
      return
    }
    next()
  } catch (err) {
    next(err)
  }
})

// ─── Dashboard stats ──────────────────────────────────────────────────────────

router.get("/", async (req, res) => {
  try {
    const [totalUsers, totalModules, totalPromos, activeEnrollments, recentSubmissions, lowSeriousness, pendingReviews] =
      await Promise.all([
        db.user.count({ where: { role: "LEARNER" } }),
        db.module.count(),
        db.promo.count({ where: { status: "ACTIVE" } }),
        db.enrollment.count({ where: { isActive: true } }),
        db.submission.findMany({
          orderBy: { submittedAt: "desc" },
          take: 8,
          include: {
            user: { select: { name: true, firstName: true } },
            module: { select: { code: true, title: true } },
          },
        }),
        db.seriousnessScore.count({ where: { total: { lt: 60 } } }),
        db.review.count({ where: { status: "SCHEDULED" } }),
      ])
    res.json({ stats: { totalUsers, totalModules, totalPromos, activeEnrollments, lowSeriousness, pendingReviews }, recentSubmissions })
  } catch (err) {
    logger.error("[ADMIN_STATS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Companies ────────────────────────────────────────────────────────────────

router.get("/companies", async (req, res) => {
  try {
    const companies = await db.company.findMany({
      include: { _count: { select: { jobOffers: true } } },
      orderBy: { name: "asc" },
      take: 200,
    })
    res.json({ companies })
  } catch (err) {
    logger.error("[ADMIN_COMPANIES_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const companySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  logoUrl: z.string().optional().nullable(),
  isPartner: z.boolean().optional(),
})

router.post("/companies", async (req, res) => {
  try {
    const parsed = companySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Nom requis." })
      return
    }
    const body = parsed.data
    const company = await db.company.create({
      data: {
        name: body.name.trim(),
        description: body.description?.trim() ?? null,
        website: body.website?.trim() ?? null,
        logoUrl: body.logoUrl?.trim() ?? null,
        isPartner: body.isPartner ?? false,
      },
    })
    res.status(201).json({ company })
  } catch (err) {
    logger.error("[ADMIN_COMPANIES_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/companies/:id", async (req, res) => {
  try {
    const parsed = companySchema.partial().safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const body = parsed.data
    const company = await db.company.update({
      where: { id: req.params.id },
      data: {
        name: body.name?.trim(),
        description: body.description !== undefined ? (body.description?.trim() ?? null) : undefined,
        website: body.website !== undefined ? (body.website?.trim() ?? null) : undefined,
        logoUrl: body.logoUrl !== undefined ? (body.logoUrl?.trim() ?? null) : undefined,
        isPartner: body.isPartner,
      },
    })
    res.json({ company })
  } catch (err) {
    logger.error("[ADMIN_COMPANY_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/companies/:id", async (req, res) => {
  try {
    audit(req, "company.deleted", { id: req.params.id })
    await db.company.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_COMPANY_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/companies/:id/offers", async (req, res) => {
  try {
    const [company, offers] = await Promise.all([
      db.company.findUnique({ where: { id: req.params.id }, select: { name: true } }),
      db.jobOffer.findMany({
        where: { companyId: req.params.id },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ])
    res.json({ company, offers })
  } catch (err) {
    logger.error("[ADMIN_OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const offerSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  requirements: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  contractType: z.string().optional().nullable(),
  durationMonths: z.number().optional().nullable(),
  minGpa: z.number().optional().nullable(),
  minSeriousness: z.number().optional().nullable(),
})

router.post("/companies/:id/offers", async (req, res) => {
  try {
    const parsed = offerSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Titre et description requis." })
      return
    }
    const body = parsed.data
    const offer = await db.jobOffer.create({
      data: {
        companyId: req.params.id,
        title: body.title.trim(),
        description: body.description.trim(),
        requirements: body.requirements?.trim() ?? null,
        location: body.location?.trim() ?? null,
        contractType: body.contractType?.trim() ?? null,
        durationMonths: body.durationMonths ?? null,
        minGpa: body.minGpa ?? null,
        minSeriousness: body.minSeriousness ?? null,
      },
    })
    res.status(201).json({ offer })
  } catch (err) {
    logger.error("[ADMIN_OFFERS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Domains ──────────────────────────────────────────────────────────────────

router.get("/domains", async (req, res) => {
  try {
    const domains = await db.domain.findMany({
      include: { _count: { select: { tracks: true, marketSkills: true } } },
      orderBy: { name: "asc" },
      take: 200,
    })
    res.json({ domains })
  } catch (err) {
    logger.error("[ADMIN_DOMAINS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const domainSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional().nullable(),
  sector: z.string().optional().nullable(),
  trend: z.string().optional().nullable(),
  iconUrl: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
})

router.post("/domains", async (req, res) => {
  try {
    const parsed = domainSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() })
      return
    }
    const body = parsed.data
    const domain = await db.domain.create({
      data: {
        name: body.name,
        slug: body.slug,
        description: body.description ?? "",
        sector: (body.sector ?? undefined) as "DIGITAL" | "INDUSTRY" | "AERONAUTICS" | "OTHER" | undefined,
        trend: (body.trend ?? undefined) as "GROWING" | "STABLE" | "DECLINING" | undefined,
        iconUrl: body.iconUrl ?? null,
      },
    })
    res.status(201).json({ domain })
  } catch (err) {
    logger.error("[ADMIN_DOMAINS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/domains/:id", async (req, res) => {
  try {
    const parsed = domainSchema.partial().safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() })
      return
    }
    const domain = await db.domain.update({
      where: { id: req.params.id },
      data: parsed.data as never,
    })
    res.json({ domain })
  } catch (err) {
    logger.error("[ADMIN_DOMAIN_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/domains/:id", async (req, res) => {
  try {
    audit(req, "domain.deleted", { id: req.params.id })
    await db.domain.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_DOMAIN_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Forum posts ──────────────────────────────────────────────────────────────

router.get("/forum/posts", async (req, res) => {
  try {
    const posts = await db.forumPost.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true } },
        promo: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    })
    res.json({ posts })
  } catch (err) {
    logger.error("[ADMIN_FORUM_POSTS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const forumPostSchema = z.object({
  isPinned: z.boolean().optional(),
  isFlagged: z.boolean().optional(),
  isDeleted: z.boolean().optional(),
})

router.patch("/forum/posts/:id", async (req, res) => {
  try {
    const parsed = forumPostSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const post = await db.forumPost.update({
      where: { id: req.params.id },
      data: parsed.data,
    })
    res.json({ post })
  } catch (err) {
    logger.error("[ADMIN_FORUM_POST_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/forum/posts/:id", async (req, res) => {
  try {
    await db.forumPost.update({ where: { id: req.params.id }, data: { isDeleted: true } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_FORUM_POST_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Market skills ────────────────────────────────────────────────────────────

router.get("/market-skills", async (req, res) => {
  try {
    const marketSkills = await db.marketSkill.findMany({
      include: { domain: { select: { id: true, name: true } } },
      orderBy: { updatedAt: "desc" },
      take: 500,
    })
    res.json({ marketSkills })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILLS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const marketSkillSchema = z.object({
  domainId: z.string().min(1),
  name: z.string().min(1),
  horizon: z.string().optional(),
  demandScore: z.number().optional(),
  avgSalary: z.string().optional().nullable(),
  sources: z.record(z.string(), z.unknown()).optional(),
  isActive: z.boolean().optional(),
})

router.post("/market-skills", async (req, res) => {
  try {
    const parsed = marketSkillSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() })
      return
    }
    const body = parsed.data
    const marketSkill = await db.marketSkill.create({
      data: {
        domainId: body.domainId,
        name: body.name,
        horizon: (body.horizon ?? "NOW") as "NOW" | "MONTHS_3_6" | "YEARS_1_2" | "DECLINING",
        demandScore: body.demandScore ?? 50,
        avgSalary: body.avgSalary ?? null,
        sources: (body.sources ?? {}) as object,
        isActive: body.isActive ?? true,
      },
    })
    res.status(201).json({ marketSkill })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILLS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/market-skills/:id", async (req, res) => {
  try {
    const parsed = marketSkillSchema.partial().safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() })
      return
    }
    const marketSkill = await db.marketSkill.update({
      where: { id: req.params.id },
      data: parsed.data as never,
    })
    res.json({ marketSkill })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILL_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/market-skills/:id", async (req, res) => {
  try {
    audit(req, "marketSkill.deleted", { id: req.params.id })
    await db.marketSkill.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILL_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Modules ──────────────────────────────────────────────────────────────────

router.get("/modules", async (req, res) => {
  try {
    const modules = await db.module.findMany({
      include: {
        levelRef: { include: { track: { include: { domain: true } } } },
        _count: { select: { exercises: true, submissions: true } },
      },
      orderBy: [{ levelRef: { track: { domain: { name: "asc" } } } }, { order: "asc" }],
      take: 200,
    })
    res.json({ modules })
  } catch (err) {
    logger.error("[ADMIN_MODULES_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/offers/:id", async (req, res) => {
  try {
    audit(req, "jobOffer.deleted", { id: req.params.id })
    await db.jobOffer.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_OFFER_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/modules/:id", async (req, res) => {
  try {
    const moduleData = await db.module.findUnique({
      where: { id: req.params.id },
      include: {
        exercises: { orderBy: { order: "asc" } },
        skills: true,
        levelRef: { include: { track: { include: { domain: true } } } },
      },
    })
    if (!moduleData) {
      res.status(404).json({ error: "Module introuvable." })
      return
    }
    res.json({ module: moduleData })
  } catch (err) {
    logger.error("[ADMIN_MODULE_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/levels", async (req, res) => {
  try {
    const levels = await db.level.findMany({
      include: { track: { include: { domain: true } } },
      orderBy: [{ track: { domain: { name: "asc" } } }, { order: "asc" }],
      take: 200,
    })
    res.json({ levels })
  } catch (err) {
    logger.error("[ADMIN_LEVELS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const moduleSchema = z.object({
  levelId: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  level: z.string().optional(),
  order: z.number().optional(),
  durationDays: z.number().optional(),
  gpaWeight: z.number().optional(),
  pdfUrl: z.string().optional().nullable(),
  isPublished: z.boolean().optional(),
  exercises: z.array(z.object({
    title: z.string(),
    description: z.string(),
    order: z.number().optional(),
    difficulty: z.number().optional(),
    isDefi: z.boolean().optional(),
  })).optional(),
  skills: z.array(z.object({ name: z.string() })).optional(),
})

router.post("/modules", async (req, res) => {
  try {
    const parsed = moduleSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Code, titre et levelId requis." })
      return
    }
    const body = parsed.data
    const moduleData = await db.module.create({
      data: {
        levelId: body.levelId,
        code: body.code.toUpperCase(),
        title: body.title,
        description: body.description ?? "",
        level: (body.level ?? "BEGINNER") as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
        order: body.order ?? 1,
        durationDays: body.durationDays ?? 3,
        gpaWeight: body.gpaWeight ?? 1,
        pdfUrl: body.pdfUrl || null,
        isPublished: body.isPublished ?? false,
        exercises: {
          create: (body.exercises ?? []).map((e, i) => ({
            title: e.title,
            description: e.description ?? "",
            order: e.order ?? i + 1,
            difficulty: e.difficulty ?? 1,
            isDefi: e.isDefi ?? false,
          })),
        },
        skills: {
          create: (body.skills ?? []).map((s) => ({ name: s.name })),
        },
      },
    })
    res.status(201).json(moduleData)
  } catch (err) {
    logger.error("[ADMIN_MODULE_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/modules/:id", async (req, res) => {
  try {
    const parsed = moduleSchema.partial().safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const body = parsed.data
    const id = req.params.id

    const moduleData = await db.module.update({
      where: { id },
      data: {
        levelId: body.levelId,
        code: body.code?.toUpperCase(),
        title: body.title,
        description: body.description,
        level: body.level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | undefined,
        order: body.order,
        durationDays: body.durationDays,
        gpaWeight: body.gpaWeight,
        pdfUrl: body.pdfUrl !== undefined ? (body.pdfUrl || null) : undefined,
        isPublished: body.isPublished,
      },
    })

    if (body.exercises !== undefined) {
      await db.exercise.deleteMany({ where: { moduleId: id } })
      if (body.exercises.length > 0) {
        await db.exercise.createMany({
          data: body.exercises.map((e, i) => ({
            moduleId: id,
            title: e.title,
            description: e.description ?? "",
            order: e.order ?? i + 1,
            difficulty: e.difficulty ?? 1,
            isDefi: e.isDefi ?? false,
          })),
        })
      }
    }

    if (body.skills !== undefined) {
      await db.moduleSkill.deleteMany({ where: { moduleId: id } })
      if (body.skills.length > 0) {
        await db.moduleSkill.createMany({
          data: body.skills.map((s) => ({ moduleId: id, name: s.name })),
        })
      }
    }

    res.json(moduleData)
  } catch (err) {
    logger.error("[ADMIN_MODULE_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/modules/:id", async (req, res) => {
  try {
    audit(req, "module.deleted", { id: req.params.id })
    await db.module.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_MODULE_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Promos ───────────────────────────────────────────────────────────────────

router.get("/promos", async (req, res) => {
  try {
    const promos = await db.promo.findMany({
      include: {
        track: { include: { domain: true } },
        _count: { select: { members: true, forumPosts: true } },
      },
      orderBy: { startDate: "desc" },
      take: 200,
    })
    res.json({ promos })
  } catch (err) {
    logger.error("[ADMIN_PROMOS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const promoSchema = z.object({
  name: z.string().min(1),
  trackId: z.string().min(1),
  status: z.string().optional(),
  maxSize: z.number().optional(),
  startDate: z.string().min(1),
  endDate: z.string().optional().nullable(),
})

router.post("/promos", async (req, res) => {
  try {
    const parsed = promoSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Nom, parcours et date requis." })
      return
    }
    const body = parsed.data
    const promo = await db.promo.create({
      data: {
        name: body.name,
        trackId: body.trackId,
        status: (body.status ?? "UPCOMING") as "UPCOMING" | "ACTIVE" | "COMPLETED",
        maxSize: body.maxSize ?? 30,
        startDate: new Date(body.startDate),
        endDate: body.endDate ? new Date(body.endDate) : null,
      },
    })
    res.status(201).json(promo)
  } catch (err) {
    logger.error("[ADMIN_PROMO_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/promos/:id", async (req, res) => {
  try {
    const [promo, tracks, allUsers] = await Promise.all([
      db.promo.findUnique({
        where: { id: req.params.id },
        include: {
          track: { include: { domain: true } },
          members: {
            include: {
              user: {
                select: {
                  id: true, name: true, firstName: true, lastName: true, email: true,
                  enrollments: { where: { isActive: true }, include: { gpa: true }, take: 1 },
                },
              },
            },
            orderBy: { joinedAt: "asc" },
          },
        },
      }),
      db.track.findMany({
        where: { isPublished: true },
        include: { domain: true },
        orderBy: { name: "asc" },
      }),
      db.user.findMany({
        where: { role: "LEARNER" },
        select: { id: true, name: true, firstName: true, lastName: true, email: true },
        orderBy: { name: "asc" },
      }),
    ])
    if (!promo) {
      res.status(404).json({ error: "Promo introuvable." })
      return
    }
    res.json({ promo, tracks, allUsers })
  } catch (err) {
    logger.error("[ADMIN_PROMO_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/promos/:id", async (req, res) => {
  try {
    const parsed = promoSchema.partial().safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const body = parsed.data
    const promo = await db.promo.update({
      where: { id: req.params.id },
      data: {
        name: body.name,
        trackId: body.trackId,
        status: body.status as "UPCOMING" | "ACTIVE" | "COMPLETED" | undefined,
        maxSize: body.maxSize !== undefined ? Number(body.maxSize) : undefined,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate !== undefined ? (body.endDate ? new Date(body.endDate) : null) : undefined,
      },
    })
    res.json(promo)
  } catch (err) {
    logger.error("[ADMIN_PROMO_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/promos/:id/members", async (req, res) => {
  try {
    const { userId } = req.body as { userId?: string }
    if (!userId) {
      res.status(400).json({ error: "userId requis." })
      return
    }
    const promo = await db.promo.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { members: true } } },
    })
    if (!promo) {
      res.status(404).json({ error: "Promo introuvable." })
      return
    }
    if (promo._count.members >= promo.maxSize) {
      res.status(400).json({ error: "Promo pleine." })
      return
    }
    const member = await db.promoMember.create({
      data: { promoId: promo.id, userId },
      include: {
        user: {
          select: {
            id: true, name: true, firstName: true, lastName: true, email: true,
            enrollments: { where: { isActive: true }, include: { gpa: true }, take: 1 },
          },
        },
      },
    })
    res.status(201).json(member)
  } catch (err) {
    logger.error("[ADMIN_PROMO_ADD_MEMBER]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/promos/:id/members/:memberId", async (req, res) => {
  try {
    await db.promoMember.delete({ where: { id: req.params.memberId } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_PROMO_REMOVE_MEMBER]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/promos/:id/events", async (req, res) => {
  try {
    const events = await db.promoEvent.findMany({
      where: { promoId: req.params.id },
      orderBy: { scheduledAt: "asc" },
    })
    res.json({ events })
  } catch (err) {
    logger.error("[ADMIN_PROMO_EVENTS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/promos/:id/events/:eventId", async (req, res) => {
  try {
    await db.promoEvent.delete({ where: { id: req.params.eventId } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_PROMO_EVENT_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const promoEventSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  type: z.string().optional(),
  scheduledAt: z.string().min(1),
  durationMin: z.number().optional(),
  meetingUrl: z.string().optional().nullable(),
})

router.post("/promos/:id/events", async (req, res) => {
  try {
    const parsed = promoEventSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Titre et date requis." })
      return
    }
    const body = parsed.data
    const event = await db.promoEvent.create({
      data: {
        promoId: req.params.id,
        title: body.title.trim(),
        description: body.description?.trim() ?? null,
        type: (body.type ?? "MEETUP") as "FRIDAY_WRAP" | "DEMO_DAY" | "HACKATHON" | "MEETUP" | "COMPANY_VISIT",
        scheduledAt: new Date(body.scheduledAt),
        durationMin: body.durationMin ?? 60,
        meetingUrl: body.meetingUrl?.trim() ?? null,
      },
    })

    // Notifie les membres de la promo du nouvel événement (in-app + push + email).
    notifyPromoMembers(req.params.id, {
      type: "event",
      title: event.title,
      message:
        event.description ??
        `Nouvel événement le ${event.scheduledAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`,
      link: "/dashboard/promo",
      excludeUserId: req.user!.userId,
    }).catch((err) =>
      logger.error("[ADMIN_EVENT_NOTIFY]", { error: err instanceof Error ? err.message : String(err) })
    )

    res.status(201).json({ event })
  } catch (err) {
    logger.error("[ADMIN_PROMO_EVENTS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Reviews ──────────────────────────────────────────────────────────────────

router.get("/reviews", async (req, res) => {
  try {
    const reviews = await db.review.findMany({
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
      orderBy: { scheduledAt: "asc" },
    })
    res.json({ reviews })
  } catch (err) {
    logger.error("[ADMIN_REVIEWS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const reviewScheduleSchema = z.object({
  learnerId: z.string().min(1),
  reviewerId: z.string().min(1),
  moduleId: z.string().min(1),
  type: z.string().optional(),
  scheduledAt: z.string().min(1),
  notes: z.string().optional().nullable(),
})

router.post("/reviews", async (req, res) => {
  try {
    const parsed = reviewScheduleSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Champs requis manquants." })
      return
    }
    const body = parsed.data
    const review = await db.review.create({
      data: {
        learnerId: body.learnerId,
        reviewerId: body.reviewerId,
        moduleId: body.moduleId,
        type: (body.type ?? "HUMAN_REVIEW") as "HUMAN_REVIEW" | "AI_REVIEW",
        scheduledAt: new Date(body.scheduledAt),
        notes: body.notes ?? undefined,
      },
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
    })
    res.status(201).json({ review })
  } catch (err) {
    logger.error("[ADMIN_REVIEWS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const reviewUpdateSchema = z.object({
  status: z.string(),
  conductedAt: z.string().optional().nullable(),
  duration: z.number().optional().nullable(),
  score: z.number().optional().nullable(),
  notes: z.string().optional().nullable(),
  answers: z.array(z.unknown()).optional(),
})

router.patch("/reviews/:id", async (req, res) => {
  try {
    const parsed = reviewUpdateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const body = parsed.data
    const review = await db.review.update({
      where: { id: req.params.id },
      data: {
        status: body.status as "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW" | "PENDING",
        conductedAt: body.conductedAt ? new Date(body.conductedAt) : undefined,
        duration: body.duration ?? undefined,
        score: body.score ?? undefined,
        notes: body.notes ?? undefined,
        answers: body.answers as object[] | undefined,
      },
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
    })

    if (body.status === "COMPLETED" && typeof body.score === "number") {
      await db.moduleProgress.updateMany({
        where: { enrollment: { userId: review.learnerId }, moduleId: review.moduleId },
        data: { reviewStatus: body.score >= 10 ? "PASSED" : "FAILED" },
      })
    }

    res.json({ review })
  } catch (err) {
    logger.error("[ADMIN_REVIEW_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/reviews/:id", async (req, res) => {
  try {
    await db.review.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_REVIEW_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Support ──────────────────────────────────────────────────────────────────

router.get("/support", async (req, res) => {
  try {
    const tickets = await db.supportTicket.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
        responder: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    })
    res.json({ tickets })
  } catch (err) {
    logger.error("[ADMIN_SUPPORT_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Tracks ───────────────────────────────────────────────────────────────────

router.get("/tracks", async (req, res) => {
  try {
    const tracks = await db.track.findMany({
      include: { domain: { select: { id: true, name: true } }, _count: { select: { levels: true, enrollments: true } } },
      orderBy: { createdAt: "desc" },
    })
    res.json({ tracks })
  } catch (err) {
    logger.error("[ADMIN_TRACKS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const trackSchema = z.object({
  domainId: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional().nullable(),
  targetJob: z.string().min(1),
  estimatedMonths: z.number().optional(),
  language: z.string().optional(),
  mode: z.string().optional(),
  trackType: z.string().optional(),
  averageSalary: z.string().optional().nullable(),
  minGpaForStage: z.number().optional(),
  isPublished: z.boolean().optional(),
  minGpaForCert: z.number().optional(),
})

router.post("/tracks", async (req, res) => {
  try {
    const parsed = trackSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() })
      return
    }
    const body = parsed.data
    const track = await db.track.create({
      data: {
        domainId: body.domainId,
        name: body.name,
        slug: body.slug,
        description: body.description ?? "",
        targetJob: body.targetJob,
        estimatedMonths: body.estimatedMonths ?? 6,
        averageSalary: body.averageSalary ?? null,
        minGpaForStage: body.minGpaForStage ?? 12,
        language: (body.language ?? "FR") as "FR" | "EN",
        mode: (body.mode ?? "CLASSIC") as "CLASSIC" | "AI_GENERATED",
        trackType: (body.trackType ?? "FULL_RECONVERSION") as "FULL_RECONVERSION" | "SPECIALIZATION" | "UPSKILLING",
        isPublished: body.isPublished ?? false,
        minGpaForCert: body.minGpaForCert ?? 14,
      },
    })
    res.status(201).json({ track })
  } catch (err) {
    logger.error("[ADMIN_TRACKS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/tracks/:id", async (req, res) => {
  try {
    const parsed = trackSchema.partial().safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() })
      return
    }
    const body = parsed.data
    const track = await db.track.update({
      where: { id: req.params.id },
      data: {
        domainId: body.domainId,
        name: body.name,
        slug: body.slug,
        description: body.description ?? undefined,
        targetJob: body.targetJob,
        estimatedMonths: body.estimatedMonths,
        language: body.language as "FR" | "EN" | undefined,
        mode: body.mode as "CLASSIC" | "AI_GENERATED" | undefined,
        trackType: body.trackType as "FULL_RECONVERSION" | "SPECIALIZATION" | "UPSKILLING" | undefined,
        averageSalary: body.averageSalary !== undefined ? (body.averageSalary ?? null) : undefined,
        minGpaForStage: body.minGpaForStage,
        isPublished: body.isPublished,
        minGpaForCert: body.minGpaForCert,
      },
    })
    res.json({ track })
  } catch (err) {
    logger.error("[ADMIN_TRACK_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/tracks/:id", async (req, res) => {
  try {
    await db.track.delete({ where: { id: req.params.id } })
    res.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_TRACK_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Users ────────────────────────────────────────────────────────────────────

router.get("/audit-logs", async (req, res) => {
  if (req.user?.role !== "SUPER_ADMIN") {
    res.status(403).json({ error: "Réservé aux super admins." })
    return
  }
  const take = Math.min(Number(req.query.limit) || 100, 500)
  const action = typeof req.query.action === "string" ? req.query.action : undefined
  const logs = await db.auditLog.findMany({ where: action ? { action } : undefined, orderBy: { createdAt: "desc" }, take })
  res.json({ logs })
})

router.get("/users", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : ""
    const [users, companies] = await Promise.all([
      db.user.findMany({
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { email: { contains: q, mode: "insensitive" } },
                { firstName: { contains: q, mode: "insensitive" } },
                { lastName: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
        include: {
          enrollments: {
            where: { isActive: true },
            include: { track: true, gpa: true, seriousnessScore: true },
            take: 1,
          },
          _count: { select: { submissions: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      db.company.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ])
    res.json({ users, companies })
  } catch (err) {
    logger.error("[ADMIN_USERS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const roleSchema = z.object({
  role: z.string().optional(),
  companyId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
})

router.patch("/users/:id/role", async (req, res) => {
  try {
    const parsed = roleSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Rôle invalide." })
      return
    }
    const { role, companyId, isActive } = parsed.data

    // Seul un SUPER_ADMIN peut attribuer le rôle SUPER_ADMIN ou modifier/désactiver un compte SUPER_ADMIN.
    // Sans cette règle, un ADMIN compromis pourrait se créer un second compte tout-puissant.
    const actorIsSuperAdmin = req.user!.role === "SUPER_ADMIN"
    const target = await db.user.findUnique({ where: { id: req.params.id }, select: { role: true } })
    if (!target) {
      res.status(404).json({ error: "Utilisateur introuvable." })
      return
    }
    if (!actorIsSuperAdmin && (role === "SUPER_ADMIN" || target.role === "SUPER_ADMIN")) {
      audit(req, "user.role.denied", { targetId: req.params.id, requestedRole: role })
      res.status(403).json({ error: "Seul un super administrateur peut gérer les comptes SUPER_ADMIN." })
      return
    }

    // Toggle actif/inactif uniquement
    if (isActive !== undefined && role === undefined) {
      audit(req, "user.active.changed", { targetId: req.params.id, isActive })
      const updated = await db.user.update({
        where: { id: req.params.id },
        data: { isActive: Boolean(isActive) },
        select: { id: true, email: true, isActive: true },
      })
      // Invalide le cache d'état : la désactivation prend effet immédiatement.
      invalidateUserState(req.params.id)
      res.json({ success: true, user: updated })
      return
    }

    if (!role) {
      res.status(400).json({ error: "Rôle invalide." })
      return
    }
    const ALLOWED_ROLES = ["LEARNER", "REVIEWER", "ADMIN", "SUPER_ADMIN", "RECRUITER"]

    if (!ALLOWED_ROLES.includes(role)) {
      res.status(400).json({ error: "Rôle invalide." })
      return
    }
    if (req.params.id === req.user!.userId && role !== req.user!.role) {
      res.status(403).json({ error: "Tu ne peux pas modifier ton propre rôle." })
      return
    }
    if (role === "RECRUITER" && !companyId) {
      res.status(400).json({ error: "Un recruteur doit être lié à une entreprise." })
      return
    }
    if (role !== "RECRUITER" && companyId) {
      res.status(400).json({ error: "Seul le rôle recruteur accepte un companyId." })
      return
    }
    if (companyId) {
      const company = await db.company.findUnique({ where: { id: companyId } })
      if (!company) {
        res.status(404).json({ error: "Entreprise introuvable." })
        return
      }
    }

    audit(req, "user.role.changed", { targetId: req.params.id, from: target.role, to: role })
    const updated = await db.user.update({
      where: { id: req.params.id },
      data: {
        role: role as "LEARNER" | "REVIEWER" | "ADMIN" | "SUPER_ADMIN" | "RECRUITER",
        companyId: role === "RECRUITER" ? companyId : null,
      },
      select: { id: true, email: true, role: true, companyId: true },
    })
    invalidateUserState(req.params.id)

    res.json({ success: true, user: updated })
  } catch (err) {
    logger.error("[ADMIN_USER_ROLE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Internships ──────────────────────────────────────────────────────────────

router.get("/internships", async (req, res) => {
  try {
    const internships = await db.internship.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true, email: true } },
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    })
    res.json({ internships })
  } catch (err) {
    logger.error("[ADMIN_INTERNSHIPS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const internshipSchema = z.object({
  userId: z.string().min(1),
  companyId: z.string().min(1),
  jobOfferId: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  status: z.string().optional(),
})

router.post("/internships", async (req, res) => {
  try {
    const parsed = internshipSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "userId et companyId requis." })
      return
    }
    const body = parsed.data
    const internship = await db.internship.create({
      data: {
        userId: body.userId,
        companyId: body.companyId,
        jobOfferId: body.jobOfferId ?? null,
        startDate: body.startDate ? new Date(body.startDate) : null,
        endDate: body.endDate ? new Date(body.endDate) : null,
        status: body.status ?? "PENDING",
      },
    })
    res.status(201).json({ internship })
  } catch (err) {
    logger.error("[ADMIN_INTERNSHIPS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Offers candidates ────────────────────────────────────────────────────────

router.get("/offers/:id/candidates", async (req, res) => {
  try {
    const offer = await db.jobOffer.findUnique({ where: { id: req.params.id } })
    if (!offer) {
      res.status(404).json({ error: "Offre introuvable." })
      return
    }

    const users = await db.user.findMany({
      where: { role: "LEARNER" },
      include: {
        enrollments: {
          where: { isActive: true },
          include: {
            track: { include: { domain: true } },
            gpa: true,
            seriousnessScore: true,
            moduleProgresses: { where: { status: "COMPLETED" }, include: { module: { include: { skills: true } } } },
          },
        },
        applications: { where: { jobOfferId: offer.id } },
      },
    })

    const scored = users
      .map((user) => {
        const enrollment = user.enrollments[0]
        if (!enrollment) return null
        const gpa = enrollment.gpa?.currentGpa ?? 0
        const seriousness = enrollment.seriousnessScore?.total ?? 0
        const completedModules = enrollment.moduleProgresses.length

        if (offer.minGpa && gpa < offer.minGpa) return null
        if (offer.minSeriousness && seriousness < offer.minSeriousness) return null

        const skills = new Set<string>()
        for (const mp of enrollment.moduleProgresses) {
          for (const s of mp.module.skills) skills.add(s.name)
        }

        const score = gpa * 0.5 + seriousness * 0.5

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          gpa,
          seriousness,
          completedModules,
          track: enrollment.track.name,
          domain: enrollment.track.domain.name,
          skills: Array.from(skills).slice(0, 10),
          score,
          hasApplied: user.applications.length > 0,
        }
      })
      .filter((u): u is NonNullable<typeof u> => u !== null)
      .sort((a, b) => b.score - a.score)

    res.json({ candidates: scored.slice(0, 50) })
  } catch (err) {
    logger.error("[ADMIN_OFFER_CANDIDATES]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Prompts IA : overrides admin ─────────────────────────────────────────────

const promptKeySchema = z.enum([
  "document_review",
  "interview.questions",
  "interview.score",
  "career_studio.tasks",
  "career_studio.skills",
  "career_studio.statement",
  "career_studio.paths",
])

// Liste les clés connues + overrides existants.
router.get("/prompts", async (_req, res) => {
  try {
    const overrides = await db.promptOverride.findMany({ orderBy: { key: "asc" } })
    res.json({
      keys: promptKeySchema.options,
      overrides: Object.fromEntries(overrides.map((o) => [o.key, { prompt: o.prompt, updatedAt: o.updatedAt }])),
    })
  } catch (err) {
    logger.error("[ADMIN_PROMPTS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Crée/remplace un override de prompt.
router.put("/prompts/:key", async (req, res) => {
  try {
    const key = promptKeySchema.safeParse(req.params.key)
    const body = z.object({ prompt: z.string().min(10).max(20000) }).safeParse(req.body)
    if (!key.success || !body.success) {
      res.status(400).json({ error: "key invalide ou prompt trop court/vide." })
      return
    }
    const override = await db.promptOverride.upsert({
      where: { key: key.data },
      create: { key: key.data, prompt: body.data.prompt, updatedBy: req.user!.userId },
      update: { prompt: body.data.prompt, updatedBy: req.user!.userId },
    })
    res.json({ override })
  } catch (err) {
    logger.error("[ADMIN_PROMPT_PUT]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Track requests (demandes de parcours des learners) ───────────────────────

// Liste les demandes, filtrables par status.
router.get("/track-requests", async (req, res) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined
    const requests = await db.trackRequest.findMany({
      where: status ? { status: status as "PENDING" | "REVIEWING" | "GENERATED" | "PUBLISHED" | "REJECTED" } : {},
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: { select: { id: true, name: true, email: true, weeklyHours: true, onboardingData: true } },
        domain: { select: { id: true, name: true } },
        track: { select: { id: true, name: true, slug: true, isPublished: true } },
      },
    })
    res.json({ requests })
  } catch (err) {
    logger.error("[ADMIN_TRACK_REQUESTS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const trackRequestPatchSchema = z.object({
  status: z.enum(["PENDING", "REVIEWING", "GENERATED", "PUBLISHED", "REJECTED"]).optional(),
  adminNotes: z.string().max(2000).optional(),
  trackId: z.string().nullable().optional(),
})

// Met à jour une demande — et notifie le learner sur les transitions clés
// (GENERATED : parcours en préparation / PUBLISHED : parcours dispo).
router.patch("/track-requests/:id", async (req, res) => {
  try {
    const parsed = trackRequestPatchSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Payload invalide." })
      return
    }
    const existing = await db.trackRequest.findUnique({
      where: { id: req.params.id },
      include: { track: { select: { slug: true, name: true, isPublished: true } } },
    })
    if (!existing) {
      res.status(404).json({ error: "Demande introuvable." })
      return
    }

    const { status, adminNotes, trackId } = parsed.data
    if (trackId) {
      const track = await db.track.findUnique({ where: { id: trackId } })
      if (!track) {
        res.status(404).json({ error: "Track introuvable." })
        return
      }
    }

    const request = await db.trackRequest.update({
      where: { id: req.params.id },
      data: {
        ...(status ? { status } : {}),
        ...(adminNotes !== undefined ? { adminNotes } : {}),
        ...(trackId !== undefined ? { trackId } : {}),
      },
      include: {
        user: { select: { id: true, name: true } },
        track: { select: { slug: true, name: true, isPublished: true } },
      },
    })

    // Notifications learner selon la transition.
    if (status === "GENERATED" && existing.status !== "GENERATED" && request.track) {
      notifyUser(request.user.id, {
        type: "track_request",
        title: "Ton parcours est en préparation",
        message: `Ta demande "${existing.topic}" est en cours de génération : "${request.track.name}". Tu seras notifié à sa publication.`,
        link: `/track/${request.track.slug}`,
      }).catch((err) => logger.error("[TRACK_REQUEST_NOTIFY]", { error: err instanceof Error ? err.message : String(err) }))
    } else if (status === "PUBLISHED" && existing.status !== "PUBLISHED" && request.track) {
      notifyUser(request.user.id, {
        type: "track_request",
        title: "Ton parcours est disponible",
        message: `"${request.track.name}" — le parcours que tu avais demandé est publié.`,
        link: `/track/${request.track.slug}`,
      }).catch((err) => logger.error("[TRACK_REQUEST_NOTIFY]", { error: err instanceof Error ? err.message : String(err) }))
    } else if (status === "REJECTED" && existing.status !== "REJECTED") {
      notifyUser(request.user.id, {
        type: "track_request",
        title: "Demande de parcours",
        message: `Ta demande "${existing.topic}" n'a pas pu être retenue pour l'instant.${adminNotes ? ` ${adminNotes}` : ""}`,
        link: "/request-track",
      }).catch((err) => logger.error("[TRACK_REQUEST_NOTIFY]", { error: err instanceof Error ? err.message : String(err) }))
    }

    res.json({ request })
  } catch (err) {
    logger.error("[ADMIN_TRACK_REQUEST_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Supprime un override → retour au prompt par défaut.
router.delete("/prompts/:key", async (req, res) => {
  try {
    const key = promptKeySchema.safeParse(req.params.key)
    if (!key.success) {
      res.status(400).json({ error: "key invalide." })
      return
    }
    await db.promptOverride.deleteMany({ where: { key: key.data } })
    res.json({ ok: true })
  } catch (err) {
    logger.error("[ADMIN_PROMPT_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

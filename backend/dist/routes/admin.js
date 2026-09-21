"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
router.use(auth_1.authMiddleware);
router.use((req, res, next) => {
    if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
        res.status(403).json({ error: "Non autorisé." });
        return;
    }
    next();
});
// ─── Dashboard stats ──────────────────────────────────────────────────────────
router.get("/", async (req, res) => {
    try {
        const [totalUsers, totalModules, totalPromos, activeEnrollments, recentSubmissions, lowSeriousness, pendingReviews] = await Promise.all([
            db_1.db.user.count({ where: { role: "LEARNER" } }),
            db_1.db.module.count(),
            db_1.db.promo.count({ where: { status: "ACTIVE" } }),
            db_1.db.enrollment.count({ where: { isActive: true } }),
            db_1.db.submission.findMany({
                orderBy: { submittedAt: "desc" },
                take: 8,
                include: {
                    user: { select: { name: true, firstName: true } },
                    module: { select: { code: true, title: true } },
                },
            }),
            db_1.db.seriousnessScore.count({ where: { total: { lt: 60 } } }),
            db_1.db.review.count({ where: { status: "SCHEDULED" } }),
        ]);
        res.json({ stats: { totalUsers, totalModules, totalPromos, activeEnrollments, lowSeriousness, pendingReviews }, recentSubmissions });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_STATS]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Companies ────────────────────────────────────────────────────────────────
router.get("/companies", async (req, res) => {
    try {
        const companies = await db_1.db.company.findMany({
            include: { _count: { select: { jobOffers: true } } },
            orderBy: { name: "asc" },
        });
        res.json({ companies });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_COMPANIES_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const companySchema = zod_1.z.object({
    name: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().nullable(),
    website: zod_1.z.string().optional().nullable(),
    logoUrl: zod_1.z.string().optional().nullable(),
    isPartner: zod_1.z.boolean().optional(),
});
router.post("/companies", async (req, res) => {
    try {
        const parsed = companySchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Nom requis." });
            return;
        }
        const body = parsed.data;
        const company = await db_1.db.company.create({
            data: {
                name: body.name.trim(),
                description: body.description?.trim() ?? null,
                website: body.website?.trim() ?? null,
                logoUrl: body.logoUrl?.trim() ?? null,
                isPartner: body.isPartner ?? false,
            },
        });
        res.status(201).json({ company });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_COMPANIES_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/companies/:id", async (req, res) => {
    try {
        const parsed = companySchema.partial().safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const body = parsed.data;
        const company = await db_1.db.company.update({
            where: { id: req.params.id },
            data: {
                name: body.name?.trim(),
                description: body.description !== undefined ? (body.description?.trim() ?? null) : undefined,
                website: body.website !== undefined ? (body.website?.trim() ?? null) : undefined,
                logoUrl: body.logoUrl !== undefined ? (body.logoUrl?.trim() ?? null) : undefined,
                isPartner: body.isPartner,
            },
        });
        res.json({ company });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_COMPANY_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/companies/:id", async (req, res) => {
    try {
        await db_1.db.company.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_COMPANY_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/companies/:id/offers", async (req, res) => {
    try {
        const [company, offers] = await Promise.all([
            db_1.db.company.findUnique({ where: { id: req.params.id }, select: { name: true } }),
            db_1.db.jobOffer.findMany({
                where: { companyId: req.params.id },
                orderBy: { createdAt: "desc" },
            }),
        ]);
        res.json({ company, offers });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const offerSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().min(1),
    requirements: zod_1.z.string().optional().nullable(),
    location: zod_1.z.string().optional().nullable(),
    contractType: zod_1.z.string().optional().nullable(),
    durationMonths: zod_1.z.number().optional().nullable(),
    minGpa: zod_1.z.number().optional().nullable(),
    minSeriousness: zod_1.z.number().optional().nullable(),
});
router.post("/companies/:id/offers", async (req, res) => {
    try {
        const parsed = offerSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Titre et description requis." });
            return;
        }
        const body = parsed.data;
        const offer = await db_1.db.jobOffer.create({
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
        });
        res.status(201).json({ offer });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_OFFERS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Domains ──────────────────────────────────────────────────────────────────
router.get("/domains", async (req, res) => {
    try {
        const domains = await db_1.db.domain.findMany({
            include: { _count: { select: { tracks: true, marketSkills: true } } },
            orderBy: { name: "asc" },
        });
        res.json({ domains });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_DOMAINS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const domainSchema = zod_1.z.object({
    name: zod_1.z.string().min(1),
    slug: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().nullable(),
    sector: zod_1.z.string().optional().nullable(),
    trend: zod_1.z.string().optional().nullable(),
    iconUrl: zod_1.z.string().optional().nullable(),
    isActive: zod_1.z.boolean().optional(),
});
router.post("/domains", async (req, res) => {
    try {
        const parsed = domainSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.flatten() });
            return;
        }
        const body = parsed.data;
        const domain = await db_1.db.domain.create({
            data: {
                name: body.name,
                slug: body.slug,
                description: body.description ?? "",
                sector: (body.sector ?? undefined),
                trend: (body.trend ?? undefined),
                iconUrl: body.iconUrl ?? null,
            },
        });
        res.status(201).json({ domain });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_DOMAINS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/domains/:id", async (req, res) => {
    try {
        const parsed = domainSchema.partial().safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.flatten() });
            return;
        }
        const domain = await db_1.db.domain.update({
            where: { id: req.params.id },
            data: parsed.data,
        });
        res.json({ domain });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_DOMAIN_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/domains/:id", async (req, res) => {
    try {
        await db_1.db.domain.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_DOMAIN_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Forum posts ──────────────────────────────────────────────────────────────
router.get("/forum/posts", async (req, res) => {
    try {
        const posts = await db_1.db.forumPost.findMany({
            include: {
                user: { select: { id: true, name: true, firstName: true } },
                promo: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
        });
        res.json({ posts });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_FORUM_POSTS]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const forumPostSchema = zod_1.z.object({
    isPinned: zod_1.z.boolean().optional(),
    isFlagged: zod_1.z.boolean().optional(),
    isDeleted: zod_1.z.boolean().optional(),
});
router.patch("/forum/posts/:id", async (req, res) => {
    try {
        const parsed = forumPostSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const post = await db_1.db.forumPost.update({
            where: { id: req.params.id },
            data: parsed.data,
        });
        res.json({ post });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_FORUM_POST_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/forum/posts/:id", async (req, res) => {
    try {
        await db_1.db.forumPost.update({ where: { id: req.params.id }, data: { isDeleted: true } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_FORUM_POST_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Market skills ────────────────────────────────────────────────────────────
router.get("/market-skills", async (req, res) => {
    try {
        const marketSkills = await db_1.db.marketSkill.findMany({
            include: { domain: { select: { id: true, name: true } } },
            orderBy: { updatedAt: "desc" },
        });
        res.json({ marketSkills });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MARKET_SKILLS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const marketSkillSchema = zod_1.z.object({
    domainId: zod_1.z.string().min(1),
    name: zod_1.z.string().min(1),
    horizon: zod_1.z.string().optional(),
    demandScore: zod_1.z.number().optional(),
    avgSalary: zod_1.z.string().optional().nullable(),
    sources: zod_1.z.record(zod_1.z.unknown()).optional(),
    isActive: zod_1.z.boolean().optional(),
});
router.post("/market-skills", async (req, res) => {
    try {
        const parsed = marketSkillSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.flatten() });
            return;
        }
        const body = parsed.data;
        const marketSkill = await db_1.db.marketSkill.create({
            data: {
                domainId: body.domainId,
                name: body.name,
                horizon: (body.horizon ?? "NOW"),
                demandScore: body.demandScore ?? 50,
                avgSalary: body.avgSalary ?? null,
                sources: (body.sources ?? {}),
                isActive: body.isActive ?? true,
            },
        });
        res.status(201).json({ marketSkill });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MARKET_SKILLS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/market-skills/:id", async (req, res) => {
    try {
        const parsed = marketSkillSchema.partial().safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.flatten() });
            return;
        }
        const marketSkill = await db_1.db.marketSkill.update({
            where: { id: req.params.id },
            data: parsed.data,
        });
        res.json({ marketSkill });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MARKET_SKILL_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/market-skills/:id", async (req, res) => {
    try {
        await db_1.db.marketSkill.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MARKET_SKILL_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Modules ──────────────────────────────────────────────────────────────────
router.get("/modules", async (req, res) => {
    try {
        const modules = await db_1.db.module.findMany({
            include: {
                levelRef: { include: { track: { include: { domain: true } } } },
                _count: { select: { exercises: true, submissions: true } },
            },
            orderBy: [{ levelRef: { track: { domain: { name: "asc" } } } }, { order: "asc" }],
        });
        res.json({ modules });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MODULES_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/offers/:id", async (req, res) => {
    try {
        await db_1.db.jobOffer.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_OFFER_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/modules/:id", async (req, res) => {
    try {
        const moduleData = await db_1.db.module.findUnique({
            where: { id: req.params.id },
            include: {
                exercises: { orderBy: { order: "asc" } },
                skills: true,
                levelRef: { include: { track: { include: { domain: true } } } },
            },
        });
        if (!moduleData) {
            res.status(404).json({ error: "Module introuvable." });
            return;
        }
        res.json({ module: moduleData });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MODULE_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/levels", async (req, res) => {
    try {
        const levels = await db_1.db.level.findMany({
            include: { track: { include: { domain: true } } },
            orderBy: [{ track: { domain: { name: "asc" } } }, { order: "asc" }],
        });
        res.json({ levels });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_LEVELS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const moduleSchema = zod_1.z.object({
    levelId: zod_1.z.string().min(1),
    code: zod_1.z.string().min(1),
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().optional(),
    level: zod_1.z.string().optional(),
    order: zod_1.z.number().optional(),
    durationDays: zod_1.z.number().optional(),
    gpaWeight: zod_1.z.number().optional(),
    pdfUrl: zod_1.z.string().optional().nullable(),
    isPublished: zod_1.z.boolean().optional(),
    exercises: zod_1.z.array(zod_1.z.object({
        title: zod_1.z.string(),
        description: zod_1.z.string(),
        order: zod_1.z.number().optional(),
        difficulty: zod_1.z.number().optional(),
        isDefi: zod_1.z.boolean().optional(),
    })).optional(),
    skills: zod_1.z.array(zod_1.z.object({ name: zod_1.z.string() })).optional(),
});
router.post("/modules", async (req, res) => {
    try {
        const parsed = moduleSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Code, titre et levelId requis." });
            return;
        }
        const body = parsed.data;
        const moduleData = await db_1.db.module.create({
            data: {
                levelId: body.levelId,
                code: body.code.toUpperCase(),
                title: body.title,
                description: body.description ?? "",
                level: (body.level ?? "BEGINNER"),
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
        });
        res.status(201).json(moduleData);
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MODULE_CREATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/modules/:id", async (req, res) => {
    try {
        const parsed = moduleSchema.partial().safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const body = parsed.data;
        const id = req.params.id;
        const moduleData = await db_1.db.module.update({
            where: { id },
            data: {
                levelId: body.levelId,
                code: body.code?.toUpperCase(),
                title: body.title,
                description: body.description,
                level: body.level,
                order: body.order,
                durationDays: body.durationDays,
                gpaWeight: body.gpaWeight,
                pdfUrl: body.pdfUrl !== undefined ? (body.pdfUrl || null) : undefined,
                isPublished: body.isPublished,
            },
        });
        if (body.exercises !== undefined) {
            await db_1.db.exercise.deleteMany({ where: { moduleId: id } });
            if (body.exercises.length > 0) {
                await db_1.db.exercise.createMany({
                    data: body.exercises.map((e, i) => ({
                        moduleId: id,
                        title: e.title,
                        description: e.description ?? "",
                        order: e.order ?? i + 1,
                        difficulty: e.difficulty ?? 1,
                        isDefi: e.isDefi ?? false,
                    })),
                });
            }
        }
        if (body.skills !== undefined) {
            await db_1.db.moduleSkill.deleteMany({ where: { moduleId: id } });
            if (body.skills.length > 0) {
                await db_1.db.moduleSkill.createMany({
                    data: body.skills.map((s) => ({ moduleId: id, name: s.name })),
                });
            }
        }
        res.json(moduleData);
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MODULE_UPDATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/modules/:id", async (req, res) => {
    try {
        await db_1.db.module.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_MODULE_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Promos ───────────────────────────────────────────────────────────────────
router.get("/promos", async (req, res) => {
    try {
        const promos = await db_1.db.promo.findMany({
            include: {
                track: { include: { domain: true } },
                _count: { select: { members: true, forumPosts: true } },
            },
            orderBy: { startDate: "desc" },
        });
        res.json({ promos });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMOS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const promoSchema = zod_1.z.object({
    name: zod_1.z.string().min(1),
    trackId: zod_1.z.string().min(1),
    status: zod_1.z.string().optional(),
    maxSize: zod_1.z.number().optional(),
    startDate: zod_1.z.string().min(1),
    endDate: zod_1.z.string().optional().nullable(),
});
router.post("/promos", async (req, res) => {
    try {
        const parsed = promoSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Nom, parcours et date requis." });
            return;
        }
        const body = parsed.data;
        const promo = await db_1.db.promo.create({
            data: {
                name: body.name,
                trackId: body.trackId,
                status: (body.status ?? "UPCOMING"),
                maxSize: body.maxSize ?? 30,
                startDate: new Date(body.startDate),
                endDate: body.endDate ? new Date(body.endDate) : null,
            },
        });
        res.status(201).json(promo);
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_CREATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/promos/:id", async (req, res) => {
    try {
        const [promo, tracks, allUsers] = await Promise.all([
            db_1.db.promo.findUnique({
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
            db_1.db.track.findMany({
                where: { isPublished: true },
                include: { domain: true },
                orderBy: { name: "asc" },
            }),
            db_1.db.user.findMany({
                where: { role: "LEARNER" },
                select: { id: true, name: true, firstName: true, lastName: true, email: true },
                orderBy: { name: "asc" },
            }),
        ]);
        if (!promo) {
            res.status(404).json({ error: "Promo introuvable." });
            return;
        }
        res.json({ promo, tracks, allUsers });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/promos/:id", async (req, res) => {
    try {
        const parsed = promoSchema.partial().safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const body = parsed.data;
        const promo = await db_1.db.promo.update({
            where: { id: req.params.id },
            data: {
                name: body.name,
                trackId: body.trackId,
                status: body.status,
                maxSize: body.maxSize !== undefined ? Number(body.maxSize) : undefined,
                startDate: body.startDate ? new Date(body.startDate) : undefined,
                endDate: body.endDate !== undefined ? (body.endDate ? new Date(body.endDate) : null) : undefined,
            },
        });
        res.json(promo);
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_UPDATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.post("/promos/:id/members", async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            res.status(400).json({ error: "userId requis." });
            return;
        }
        const promo = await db_1.db.promo.findUnique({
            where: { id: req.params.id },
            include: { _count: { select: { members: true } } },
        });
        if (!promo) {
            res.status(404).json({ error: "Promo introuvable." });
            return;
        }
        if (promo._count.members >= promo.maxSize) {
            res.status(400).json({ error: "Promo pleine." });
            return;
        }
        const member = await db_1.db.promoMember.create({
            data: { promoId: promo.id, userId },
            include: {
                user: {
                    select: {
                        id: true, name: true, firstName: true, lastName: true, email: true,
                        enrollments: { where: { isActive: true }, include: { gpa: true }, take: 1 },
                    },
                },
            },
        });
        res.status(201).json(member);
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_ADD_MEMBER]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/promos/:id/members/:memberId", async (req, res) => {
    try {
        await db_1.db.promoMember.delete({ where: { id: req.params.memberId } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_REMOVE_MEMBER]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/promos/:id/events", async (req, res) => {
    try {
        const events = await db_1.db.promoEvent.findMany({
            where: { promoId: req.params.id },
            orderBy: { scheduledAt: "asc" },
        });
        res.json({ events });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_EVENTS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/promos/:id/events/:eventId", async (req, res) => {
    try {
        await db_1.db.promoEvent.delete({ where: { id: req.params.eventId } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_EVENT_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const promoEventSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().nullable(),
    type: zod_1.z.string().optional(),
    scheduledAt: zod_1.z.string().min(1),
    durationMin: zod_1.z.number().optional(),
    meetingUrl: zod_1.z.string().optional().nullable(),
});
router.post("/promos/:id/events", async (req, res) => {
    try {
        const parsed = promoEventSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Titre et date requis." });
            return;
        }
        const body = parsed.data;
        const event = await db_1.db.promoEvent.create({
            data: {
                promoId: req.params.id,
                title: body.title.trim(),
                description: body.description?.trim() ?? null,
                type: (body.type ?? "MEETUP"),
                scheduledAt: new Date(body.scheduledAt),
                durationMin: body.durationMin ?? 60,
                meetingUrl: body.meetingUrl?.trim() ?? null,
            },
        });
        res.status(201).json({ event });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_PROMO_EVENTS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Reviews ──────────────────────────────────────────────────────────────────
router.get("/reviews", async (req, res) => {
    try {
        const reviews = await db_1.db.review.findMany({
            include: {
                learner: { select: { id: true, name: true, firstName: true, email: true } },
                reviewer: { select: { id: true, name: true, firstName: true } },
                module: { select: { id: true, title: true, code: true } },
            },
            orderBy: { scheduledAt: "asc" },
        });
        res.json({ reviews });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_REVIEWS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const reviewScheduleSchema = zod_1.z.object({
    learnerId: zod_1.z.string().min(1),
    reviewerId: zod_1.z.string().min(1),
    moduleId: zod_1.z.string().min(1),
    type: zod_1.z.string().optional(),
    scheduledAt: zod_1.z.string().min(1),
    notes: zod_1.z.string().optional().nullable(),
});
router.post("/reviews", async (req, res) => {
    try {
        const parsed = reviewScheduleSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Champs requis manquants." });
            return;
        }
        const body = parsed.data;
        const review = await db_1.db.review.create({
            data: {
                learnerId: body.learnerId,
                reviewerId: body.reviewerId,
                moduleId: body.moduleId,
                type: (body.type ?? "HUMAN_REVIEW"),
                scheduledAt: new Date(body.scheduledAt),
                notes: body.notes ?? undefined,
            },
            include: {
                learner: { select: { id: true, name: true, firstName: true, email: true } },
                reviewer: { select: { id: true, name: true, firstName: true } },
                module: { select: { id: true, title: true, code: true } },
            },
        });
        res.status(201).json({ review });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_REVIEWS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const reviewUpdateSchema = zod_1.z.object({
    status: zod_1.z.string(),
    conductedAt: zod_1.z.string().optional().nullable(),
    duration: zod_1.z.number().optional().nullable(),
    score: zod_1.z.number().optional().nullable(),
    notes: zod_1.z.string().optional().nullable(),
    answers: zod_1.z.array(zod_1.z.unknown()).optional(),
});
router.patch("/reviews/:id", async (req, res) => {
    try {
        const parsed = reviewUpdateSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const body = parsed.data;
        const review = await db_1.db.review.update({
            where: { id: req.params.id },
            data: {
                status: body.status,
                conductedAt: body.conductedAt ? new Date(body.conductedAt) : undefined,
                duration: body.duration ?? undefined,
                score: body.score ?? undefined,
                notes: body.notes ?? undefined,
                answers: body.answers,
            },
            include: {
                learner: { select: { id: true, name: true, firstName: true, email: true } },
                reviewer: { select: { id: true, name: true, firstName: true } },
                module: { select: { id: true, title: true, code: true } },
            },
        });
        if (body.status === "COMPLETED" && typeof body.score === "number") {
            await db_1.db.moduleProgress.updateMany({
                where: { enrollment: { userId: review.learnerId }, moduleId: review.moduleId },
                data: { reviewStatus: body.score >= 10 ? "PASSED" : "FAILED" },
            });
        }
        res.json({ review });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_REVIEW_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/reviews/:id", async (req, res) => {
    try {
        await db_1.db.review.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_REVIEW_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Support ──────────────────────────────────────────────────────────────────
router.get("/support", async (req, res) => {
    try {
        const tickets = await db_1.db.supportTicket.findMany({
            include: {
                user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
                responder: { select: { id: true, name: true, firstName: true } },
            },
            orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        });
        res.json({ tickets });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_SUPPORT_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Tracks ───────────────────────────────────────────────────────────────────
router.get("/tracks", async (req, res) => {
    try {
        const tracks = await db_1.db.track.findMany({
            include: { domain: { select: { id: true, name: true } }, _count: { select: { levels: true, enrollments: true } } },
            orderBy: { createdAt: "desc" },
        });
        res.json({ tracks });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_TRACKS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const trackSchema = zod_1.z.object({
    domainId: zod_1.z.string().min(1),
    name: zod_1.z.string().min(1),
    slug: zod_1.z.string().min(1),
    description: zod_1.z.string().optional().nullable(),
    targetJob: zod_1.z.string().min(1),
    estimatedMonths: zod_1.z.number().optional(),
    language: zod_1.z.string().optional(),
    mode: zod_1.z.string().optional(),
    trackType: zod_1.z.string().optional(),
    averageSalary: zod_1.z.string().optional().nullable(),
    minGpaForStage: zod_1.z.number().optional(),
    isPublished: zod_1.z.boolean().optional(),
    minGpaForCert: zod_1.z.number().optional(),
});
router.post("/tracks", async (req, res) => {
    try {
        const parsed = trackSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.flatten() });
            return;
        }
        const body = parsed.data;
        const track = await db_1.db.track.create({
            data: {
                domainId: body.domainId,
                name: body.name,
                slug: body.slug,
                description: body.description ?? "",
                targetJob: body.targetJob,
                estimatedMonths: body.estimatedMonths ?? 6,
                averageSalary: body.averageSalary ?? null,
                minGpaForStage: body.minGpaForStage ?? 12,
                language: (body.language ?? "FR"),
                mode: (body.mode ?? "CLASSIC"),
                trackType: (body.trackType ?? "FULL_RECONVERSION"),
                isPublished: body.isPublished ?? false,
                minGpaForCert: body.minGpaForCert ?? 14,
            },
        });
        res.status(201).json({ track });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_TRACKS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/tracks/:id", async (req, res) => {
    try {
        const parsed = trackSchema.partial().safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: parsed.error.flatten() });
            return;
        }
        const body = parsed.data;
        const track = await db_1.db.track.update({
            where: { id: req.params.id },
            data: {
                domainId: body.domainId,
                name: body.name,
                slug: body.slug,
                description: body.description ?? undefined,
                targetJob: body.targetJob,
                estimatedMonths: body.estimatedMonths,
                language: body.language,
                mode: body.mode,
                trackType: body.trackType,
                averageSalary: body.averageSalary !== undefined ? (body.averageSalary ?? null) : undefined,
                minGpaForStage: body.minGpaForStage,
                isPublished: body.isPublished,
                minGpaForCert: body.minGpaForCert,
            },
        });
        res.json({ track });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_TRACK_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.delete("/tracks/:id", async (req, res) => {
    try {
        await db_1.db.track.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_TRACK_DELETE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Users ────────────────────────────────────────────────────────────────────
router.get("/users", async (req, res) => {
    try {
        const q = typeof req.query.q === "string" ? req.query.q : "";
        const [users, companies] = await Promise.all([
            db_1.db.user.findMany({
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
            db_1.db.company.findMany({
                select: { id: true, name: true },
                orderBy: { name: "asc" },
            }),
        ]);
        res.json({ users, companies });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_USERS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const roleSchema = zod_1.z.object({
    role: zod_1.z.string().optional(),
    companyId: zod_1.z.string().optional().nullable(),
    isActive: zod_1.z.boolean().optional(),
});
router.patch("/users/:id/role", async (req, res) => {
    try {
        const parsed = roleSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Rôle invalide." });
            return;
        }
        const { role, companyId, isActive } = parsed.data;
        // Toggle actif/inactif uniquement
        if (isActive !== undefined && role === undefined) {
            const updated = await db_1.db.user.update({
                where: { id: req.params.id },
                data: { isActive: Boolean(isActive) },
                select: { id: true, email: true, isActive: true },
            });
            res.json({ success: true, user: updated });
            return;
        }
        if (!role) {
            res.status(400).json({ error: "Rôle invalide." });
            return;
        }
        const ALLOWED_ROLES = ["LEARNER", "REVIEWER", "ADMIN", "SUPER_ADMIN", "RECRUITER"];
        if (!ALLOWED_ROLES.includes(role)) {
            res.status(400).json({ error: "Rôle invalide." });
            return;
        }
        if (req.params.id === req.user.userId && role !== req.user.role) {
            res.status(403).json({ error: "Tu ne peux pas modifier ton propre rôle." });
            return;
        }
        if (role === "RECRUITER" && !companyId) {
            res.status(400).json({ error: "Un recruteur doit être lié à une entreprise." });
            return;
        }
        if (role !== "RECRUITER" && companyId) {
            res.status(400).json({ error: "Seul le rôle recruteur accepte un companyId." });
            return;
        }
        if (companyId) {
            const company = await db_1.db.company.findUnique({ where: { id: companyId } });
            if (!company) {
                res.status(404).json({ error: "Entreprise introuvable." });
                return;
            }
        }
        const updated = await db_1.db.user.update({
            where: { id: req.params.id },
            data: {
                role: role,
                companyId: role === "RECRUITER" ? companyId : null,
            },
            select: { id: true, email: true, role: true, companyId: true },
        });
        res.json({ success: true, user: updated });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_USER_ROLE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Internships ──────────────────────────────────────────────────────────────
router.get("/internships", async (req, res) => {
    try {
        const internships = await db_1.db.internship.findMany({
            include: {
                user: { select: { id: true, name: true, firstName: true, email: true } },
                company: { select: { id: true, name: true } },
                jobOffer: { select: { id: true, title: true } },
            },
            orderBy: { createdAt: "desc" },
        });
        res.json({ internships });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_INTERNSHIPS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const internshipSchema = zod_1.z.object({
    userId: zod_1.z.string().min(1),
    companyId: zod_1.z.string().min(1),
    jobOfferId: zod_1.z.string().optional().nullable(),
    startDate: zod_1.z.string().optional().nullable(),
    endDate: zod_1.z.string().optional().nullable(),
    status: zod_1.z.string().optional(),
});
router.post("/internships", async (req, res) => {
    try {
        const parsed = internshipSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "userId et companyId requis." });
            return;
        }
        const body = parsed.data;
        const internship = await db_1.db.internship.create({
            data: {
                userId: body.userId,
                companyId: body.companyId,
                jobOfferId: body.jobOfferId ?? null,
                startDate: body.startDate ? new Date(body.startDate) : null,
                endDate: body.endDate ? new Date(body.endDate) : null,
                status: body.status ?? "PENDING",
            },
        });
        res.status(201).json({ internship });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_INTERNSHIPS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Offers candidates ────────────────────────────────────────────────────────
router.get("/offers/:id/candidates", async (req, res) => {
    try {
        const offer = await db_1.db.jobOffer.findUnique({ where: { id: req.params.id } });
        if (!offer) {
            res.status(404).json({ error: "Offre introuvable." });
            return;
        }
        const users = await db_1.db.user.findMany({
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
        });
        const scored = users
            .map((user) => {
            const enrollment = user.enrollments[0];
            if (!enrollment)
                return null;
            const gpa = enrollment.gpa?.currentGpa ?? 0;
            const seriousness = enrollment.seriousnessScore?.total ?? 0;
            const completedModules = enrollment.moduleProgresses.length;
            if (offer.minGpa && gpa < offer.minGpa)
                return null;
            if (offer.minSeriousness && seriousness < offer.minSeriousness)
                return null;
            const skills = new Set();
            for (const mp of enrollment.moduleProgresses) {
                for (const s of mp.module.skills)
                    skills.add(s.name);
            }
            const score = gpa * 0.5 + seriousness * 0.5;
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
            };
        })
            .filter((u) => u !== null)
            .sort((a, b) => b.score - a.score);
        res.json({ candidates: scored.slice(0, 50) });
    }
    catch (err) {
        logger_1.logger.error("[ADMIN_OFFER_CANDIDATES]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

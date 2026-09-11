"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const roles_1 = require("../lib/roles");
const router = (0, express_1.Router)();
const allowedRoles = ["ADMIN", "SUPER_ADMIN", "REVIEWER", "PEDAGOGUE"];
router.use(auth_1.authMiddleware);
router.use((req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
        res.status(403).json({ error: "Non autorisé." });
        return;
    }
    next();
});
router.get("/", async (req, res) => {
    try {
        const isAdmin = req.user.role === "ADMIN" || req.user.role === "SUPER_ADMIN";
        const [reviews, learners, modules] = await Promise.all([
            db_1.db.review.findMany({
                where: isAdmin ? {} : { reviewerId: req.user.userId },
                include: {
                    learner: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
                    reviewer: { select: { id: true, name: true, firstName: true } },
                    module: { select: { id: true, title: true, code: true } },
                },
                orderBy: { scheduledAt: "asc" },
            }),
            db_1.db.user.findMany({
                where: { role: "LEARNER", isActive: true },
                select: { id: true, name: true, firstName: true, lastName: true, email: true },
                orderBy: { name: "asc" },
                take: 200,
            }),
            db_1.db.module.findMany({
                where: { isPublished: true },
                select: { id: true, title: true, code: true },
                orderBy: { order: "asc" },
            }),
        ]);
        res.json({ reviews, learners, modules, reviewerId: req.user.userId, isAdmin });
    }
    catch (err) {
        logger_1.logger.error("[REVIEWER_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const scheduleSchema = zod_1.z.object({
    learnerId: zod_1.z.string().min(1),
    reviewerId: zod_1.z.string().min(1),
    moduleId: zod_1.z.string().min(1),
    type: zod_1.z.enum(["HUMAN_REVIEW", "AI_REVIEW"]).default("HUMAN_REVIEW"),
    scheduledAt: zod_1.z.string().min(1),
    notes: zod_1.z.string().optional().nullable(),
});
router.post("/reviews", async (req, res) => {
    try {
        const parsed = scheduleSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Champs requis manquants." });
            return;
        }
        const body = parsed.data;
        const reviewerId = (0, roles_1.isAdmin)(req.user.role) ? body.reviewerId : req.user.userId;
        const review = await db_1.db.review.create({
            data: {
                learnerId: body.learnerId,
                reviewerId,
                moduleId: body.moduleId,
                type: body.type,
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
        logger_1.logger.error("[REVIEWER_REVIEWS_POST]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const evaluateSchema = zod_1.z.object({
    status: zod_1.z.string(),
    conductedAt: zod_1.z.string().optional().nullable(),
    duration: zod_1.z.number().optional().nullable(),
    score: zod_1.z.number().optional().nullable(),
    notes: zod_1.z.string().optional().nullable(),
    answers: zod_1.z.array(zod_1.z.unknown()).optional(),
});
router.patch("/reviews/:id", async (req, res) => {
    try {
        const parsed = evaluateSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const body = parsed.data;
        const existing = await db_1.db.review.findUnique({ where: { id: req.params.id } });
        if (!existing) {
            res.status(404).json({ error: "Review introuvable." });
            return;
        }
        if (!(0, roles_1.isAdmin)(req.user.role) && existing.reviewerId !== req.user.userId) {
            res.status(403).json({ error: "Non autorisé." });
            return;
        }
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
        logger_1.logger.error("[REVIEWER_REVIEW_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

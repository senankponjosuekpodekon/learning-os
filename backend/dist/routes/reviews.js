"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const review_1 = require("../lib/review");
const router = (0, express_1.Router)();
router.get("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const reviews = await db_1.db.review.findMany({
            where: { learnerId: req.user.userId },
            include: {
                module: { select: { id: true, title: true, code: true } },
                reviewer: { select: { id: true, name: true, firstName: true } },
            },
            orderBy: { scheduledAt: "asc" },
        });
        res.json({ reviews });
    }
    catch (err) {
        logger_1.logger.error("[REVIEWS_GET_ERROR]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/:id", auth_1.authMiddleware, async (req, res) => {
    try {
        const review = await db_1.db.review.findFirst({
            where: { id: req.params.id, learnerId: req.user.userId },
            include: {
                module: { select: { id: true, title: true, code: true, description: true } },
            },
        });
        if (!review) {
            res.status(404).json({ error: "Review introuvable." });
            return;
        }
        res.json({ review });
    }
    catch (err) {
        logger_1.logger.error("[REVIEW_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const aiCreateSchema = zod_1.z.object({
    moduleId: zod_1.z.string().min(1),
});
router.post("/ai", auth_1.authMiddleware, async (req, res) => {
    try {
        const parsed = aiCreateSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "moduleId requis." });
            return;
        }
        const { moduleId } = parsed.data;
        const moduleData = await db_1.db.module.findUnique({
            where: { id: moduleId },
            include: { exercises: true, skills: true },
        });
        if (!moduleData) {
            res.status(404).json({ error: "Module introuvable." });
            return;
        }
        const existing = await db_1.db.review.findFirst({
            where: { learnerId: req.user.userId, moduleId, type: "AI_REVIEW", status: { not: "COMPLETED" } },
        });
        if (existing) {
            res.json({ review: existing });
            return;
        }
        const ai = await (0, review_1.generateAIReviewQuestions)({
            moduleTitle: moduleData.title,
            moduleDescription: moduleData.description,
            exercises: moduleData.exercises.map((e) => ({ title: e.title, description: e.description })),
            skills: moduleData.skills.map((s) => ({ name: s.name })),
        });
        const review = await db_1.db.review.create({
            data: {
                learnerId: req.user.userId,
                reviewerId: req.user.userId,
                moduleId,
                type: "AI_REVIEW",
                status: "SCHEDULED",
                scheduledAt: new Date(),
                questions: ai.questions,
                aiQuestions: ai.questions,
            },
            include: {
                module: { select: { id: true, title: true, code: true } },
            },
        });
        res.status(201).json({ review });
    }
    catch (err) {
        logger_1.logger.error("[AI_REVIEW_CREATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur lors de la génération du review." });
    }
});
const answerSchema = zod_1.z.object({
    answers: zod_1.z.array(zod_1.z.object({ questionId: zod_1.z.string(), answer: zod_1.z.string() })),
});
router.post("/ai/:id/answer", auth_1.authMiddleware, async (req, res) => {
    try {
        const parsed = answerSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Réponses requises." });
            return;
        }
        const answers = parsed.data.answers;
        const review = await db_1.db.review.findFirst({
            where: { id: req.params.id, learnerId: req.user.userId, type: "AI_REVIEW" },
            include: { module: { include: { exercises: true, skills: true } } },
        });
        if (!review) {
            res.status(404).json({ error: "Review introuvable." });
            return;
        }
        const questions = review.questions ?? [];
        const result = await (0, review_1.scoreAIAnswers)({
            moduleTitle: review.module.title,
            moduleDescription: review.module.description,
            questions,
            answers,
        });
        const reviewStatus = result.score >= 10 ? "PASSED" : "FAILED";
        const [updatedReview] = await db_1.db.$transaction([
            db_1.db.review.update({
                where: { id: review.id },
                data: {
                    answers: answers,
                    score: result.score,
                    notes: `${result.notes}\n\n${result.feedback}`.trim(),
                    conductedAt: new Date(),
                    status: "COMPLETED",
                },
            }),
            db_1.db.moduleProgress.updateMany({
                where: { enrollment: { userId: req.user.userId }, moduleId: review.moduleId },
                data: { reviewStatus },
            }),
        ]);
        res.json({ review: updatedReview, result });
    }
    catch (err) {
        logger_1.logger.error("[AI_REVIEW_ANSWER]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur lors de la correction." });
    }
});
exports.default = router;

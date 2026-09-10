"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const submitSchema = zod_1.z.object({
    logic: zod_1.z.number().optional(),
    problem: zod_1.z.number().optional(),
    attention: zod_1.z.number().optional(),
    motivation: zod_1.z.number().optional(),
});
router.post("/submit", auth_1.authMiddleware, async (req, res) => {
    try {
        const parsed = submitSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides" });
            return;
        }
        const { logic, problem, attention, motivation } = parsed.data;
        const total = ((logic ?? 0) + (problem ?? 0) + (attention ?? 0) + (motivation ?? 0)) / 4;
        const placement = total >= 80 ? "ADVANCED" : total >= 55 ? "INTERMEDIATE" : "BEGINNER";
        const enrollment = await db_1.db.enrollment.findFirst({
            where: { userId: req.user?.userId, isActive: true },
            include: { track: true },
        });
        if (enrollment && req.user) {
            await db_1.db.entryTest.create({
                data: {
                    userId: req.user.userId,
                    trackId: enrollment.trackId,
                    status: "COMPLETED",
                    logicScore: logic ?? null,
                    problemScore: problem ?? null,
                    attentionScore: attention ?? null,
                    motivationScore: motivation ?? null,
                    totalScore: total,
                    placementLevel: placement,
                    completedAt: new Date(),
                },
            });
        }
        res.json({ success: true, placement, total });
    }
    catch (err) {
        logger_1.logger.error("[entry-test] submit failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

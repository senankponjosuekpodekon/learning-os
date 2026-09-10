"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const user = await db_1.db.user.findUnique({
            where: { id: req.user?.userId },
            include: {
                enrollments: {
                    where: { isActive: true },
                    include: {
                        track: { include: { domain: true } },
                        gpa: true,
                        seriousnessScore: true,
                        moduleProgresses: {
                            include: { module: true },
                            orderBy: { module: { order: "asc" } },
                            take: 8,
                        },
                    },
                    take: 1,
                },
                promoMembers: {
                    include: {
                        promo: { include: { _count: { select: { members: true } } } },
                    },
                    take: 1,
                },
            },
        });
        if (!user) {
            res.status(404).json({ error: "User not found" });
            return;
        }
        res.json({ user });
    }
    catch (err) {
        logger_1.logger.error("[dashboard] failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
exports.default = router;

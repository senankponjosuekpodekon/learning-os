"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/profile/:userId", async (req, res) => {
    try {
        const user = await db_1.db.user.findUnique({
            where: { id: req.params.userId, isActive: true },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                name: true,
                currentJob: true,
                city: true,
                role: true,
                certificates: { orderBy: { issuedAt: "desc" } },
                enrollments: {
                    where: { isActive: true },
                    include: {
                        track: { include: { domain: true } },
                        gpa: true,
                        seriousnessScore: true,
                        moduleProgresses: {
                            where: { status: "COMPLETED" },
                            include: { module: { include: { skills: true } } },
                        },
                    },
                },
            },
        });
        if (!user) {
            res.status(404).json({ error: "Profil introuvable." });
            return;
        }
        res.json({ user });
    }
    catch (err) {
        logger_1.logger.error("[public] profile failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

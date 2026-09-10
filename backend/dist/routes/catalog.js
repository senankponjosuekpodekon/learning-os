"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/domains", async (_req, res) => {
    try {
        const domains = await db_1.db.domain.findMany({
            where: { isActive: true },
            include: {
                tracks: {
                    where: { isPublished: true },
                    include: { _count: { select: { levels: true } } },
                    orderBy: { createdAt: "asc" },
                },
                marketSkills: {
                    where: { horizon: "NOW" },
                    orderBy: { demandScore: "desc" },
                    take: 4,
                },
            },
            orderBy: { createdAt: "asc" },
        });
        res.json({ domains });
    }
    catch (err) {
        logger_1.logger.error("[catalog] domains failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
exports.default = router;

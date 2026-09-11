"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const internships = await db_1.db.internship.findMany({
            where: { userId: req.user.userId },
            include: {
                company: { select: { id: true, name: true } },
                jobOffer: { select: { id: true, title: true } },
            },
            orderBy: { createdAt: "desc" },
        });
        res.json({ internships });
    }
    catch (err) {
        logger_1.logger.error("[INTERNSHIPS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

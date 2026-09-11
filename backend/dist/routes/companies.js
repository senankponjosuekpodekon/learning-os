"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const companies = await db_1.db.company.findMany({
            where: { isPartner: true },
            include: {
                jobOffers: {
                    where: { status: "OPEN" },
                    select: { id: true, title: true, minGpa: true, minSeriousness: true, location: true, contractType: true },
                },
            },
            orderBy: { name: "asc" },
        });
        res.json({ companies });
    }
    catch (err) {
        logger_1.logger.error("[COMPANIES_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/:id/offers", auth_1.authMiddleware, async (req, res) => {
    try {
        const offers = await db_1.db.jobOffer.findMany({
            where: { companyId: req.params.id, status: "OPEN" },
            orderBy: { createdAt: "desc" },
        });
        res.json({ offers });
    }
    catch (err) {
        logger_1.logger.error("[COMPANY_OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

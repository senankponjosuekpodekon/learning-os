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
router.get("/tracks", async (_req, res) => {
    try {
        const tracks = await db_1.db.track.findMany({
            where: { isPublished: true },
            select: { slug: true, updatedAt: true },
        });
        res.json({ tracks });
    }
    catch (err) {
        logger_1.logger.error("[catalog] tracks failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
router.get("/tracks/:slug", async (req, res) => {
    try {
        const { slug } = req.params;
        const track = await db_1.db.track.findUnique({
            where: { slug },
            include: {
                domain: true,
                levels: {
                    orderBy: { order: "asc" },
                    include: {
                        modules: {
                            where: { isPublished: true },
                            orderBy: { order: "asc" },
                            include: {
                                skills: true,
                                _count: { select: { exercises: true } },
                            },
                        },
                    },
                },
                promos: {
                    where: { status: "ACTIVE" },
                    orderBy: { startDate: "asc" },
                    select: { id: true, name: true, startDate: true },
                    take: 3,
                },
            },
        });
        if (!track || !track.isPublished) {
            res.status(404).json({ error: "Parcours introuvable" });
            return;
        }
        res.json({ track });
    }
    catch (err) {
        logger_1.logger.error("[catalog] track failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
exports.default = router;

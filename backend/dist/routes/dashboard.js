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
router.get("/leaderboard", auth_1.authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.userId;
        const enrollment = await db_1.db.enrollment.findFirst({
            where: { userId, isActive: true },
            include: { track: true },
        });
        const promoMember = enrollment
            ? await db_1.db.promoMember.findFirst({
                where: { userId },
                include: { promo: true },
            })
            : null;
        if (!promoMember) {
            res.json({ leaderboard: [], promo: null });
            return;
        }
        const promoMembers = await db_1.db.promoMember.findMany({
            where: { promoId: promoMember.promoId },
            include: {
                user: {
                    include: {
                        enrollments: {
                            where: { isActive: true },
                            include: {
                                gpa: true,
                                seriousnessScore: true,
                                moduleProgresses: { where: { status: "COMPLETED" } },
                            },
                        },
                    },
                },
            },
        });
        const rows = promoMembers
            .map((pm) => {
            const enroll = pm.user.enrollments[0];
            return {
                userId: pm.user.id,
                name: pm.user.firstName && pm.user.lastName
                    ? `${pm.user.firstName} ${pm.user.lastName}`
                    : pm.user.name ?? pm.user.email,
                gpa: enroll?.gpa?.currentGpa ?? 0,
                seriousness: enroll?.seriousnessScore?.total ?? 100,
                modulesCompleted: enroll?.moduleProgresses.length ?? 0,
                isCurrentUser: pm.user.id === userId,
            };
        })
            .sort((a, b) => b.gpa - a.gpa || b.seriousness - a.seriousness)
            .map((r, i) => ({ ...r, rank: i + 1 }));
        res.json({ leaderboard: rows, promo: promoMember.promo });
    }
    catch (err) {
        logger_1.logger.error("[dashboard] leaderboard failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
router.get("/reviews", auth_1.authMiddleware, async (req, res) => {
    try {
        const reviews = await db_1.db.review.findMany({
            where: { learnerId: req.user?.userId },
            include: {
                module: { select: { id: true, title: true, code: true } },
                reviewer: { select: { id: true, name: true, firstName: true } },
            },
            orderBy: { scheduledAt: "asc" },
        });
        res.json({ reviews });
    }
    catch (err) {
        logger_1.logger.error("[dashboard] reviews failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
router.get("/profile", auth_1.authMiddleware, async (req, res) => {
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
                            where: { status: "COMPLETED" },
                            include: { module: { include: { skills: true } } },
                        },
                    },
                    take: 1,
                },
                certificates: { orderBy: { issuedAt: "desc" } },
                submissions: {
                    where: { status: "PASSED" },
                    include: { module: true },
                    orderBy: { submittedAt: "desc" },
                },
                promoMembers: {
                    include: { promo: { include: { track: true } } },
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
        logger_1.logger.error("[dashboard] profile failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
router.get("/promo", auth_1.authMiddleware, async (req, res) => {
    try {
        const membership = await db_1.db.promoMember.findFirst({
            where: { userId: req.user?.userId },
            include: {
                promo: {
                    include: {
                        track: { include: { domain: true } },
                        _count: { select: { members: true } },
                        members: {
                            include: {
                                user: {
                                    select: {
                                        id: true,
                                        name: true,
                                        firstName: true,
                                        lastName: true,
                                        enrollments: {
                                            where: { isActive: true },
                                            include: { gpa: true, seriousnessScore: true },
                                            take: 1,
                                        },
                                    },
                                },
                            },
                            orderBy: { joinedAt: "asc" },
                        },
                        forumPosts: {
                            where: { parentId: null },
                            include: {
                                user: { select: { id: true, name: true, firstName: true } },
                                replies: {
                                    include: { user: { select: { id: true, name: true, firstName: true } } },
                                    orderBy: { createdAt: "asc" },
                                },
                            },
                            orderBy: { createdAt: "desc" },
                            take: 30,
                        },
                        events: {
                            where: { scheduledAt: { gte: new Date() } },
                            orderBy: { scheduledAt: "asc" },
                            take: 3,
                        },
                    },
                },
            },
        });
        if (!membership) {
            res.json({ promo: null, currentUserId: req.user?.userId });
            return;
        }
        res.json({ promo: membership.promo, currentUserId: req.user?.userId });
    }
    catch (err) {
        logger_1.logger.error("[dashboard] promo failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
exports.default = router;

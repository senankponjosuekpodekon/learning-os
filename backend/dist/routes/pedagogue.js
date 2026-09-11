"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE", "REVIEWER"];
const allowedStatuses = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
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
        const [tickets, pendingReviews, strugglingLearners] = await Promise.all([
            db_1.db.supportTicket.findMany({
                include: {
                    user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
                    responder: { select: { id: true, name: true, firstName: true } },
                },
                orderBy: [{ status: "asc" }, { createdAt: "desc" }],
                take: 100,
            }),
            db_1.db.review.count({ where: { status: "SCHEDULED" } }),
            db_1.db.enrollment.findMany({
                where: {
                    isActive: true,
                    seriousnessScore: { total: { lt: 60 } },
                },
                include: {
                    user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
                    seriousnessScore: { select: { total: true } },
                    gpa: { select: { currentGpa: true } },
                },
                take: 20,
            }),
        ]);
        res.json({ tickets, pendingReviews, strugglingLearners });
    }
    catch (err) {
        logger_1.logger.error("[PEDAGOGUE_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
const respondSchema = zod_1.z.object({
    response: zod_1.z.string().optional().nullable(),
    status: zod_1.z.string().optional(),
});
router.patch("/tickets/:id", async (req, res) => {
    try {
        const parsed = respondSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const { response, status } = parsed.data;
        if (status && !allowedStatuses.includes(status)) {
            res.status(400).json({ error: "Statut invalide." });
            return;
        }
        const now = new Date();
        const hasResponse = typeof response === "string" && response.trim().length > 0;
        const ticket = await db_1.db.supportTicket.update({
            where: { id: req.params.id },
            data: {
                response: hasResponse ? response.trim() : undefined,
                responderId: hasResponse ? req.user.userId : undefined,
                respondedAt: hasResponse ? now : undefined,
                status: status,
                resolvedAt: status === "RESOLVED" || status === "CLOSED" ? now : undefined,
            },
            include: {
                user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
                responder: { select: { id: true, name: true, firstName: true } },
            },
        });
        res.json({ ticket });
    }
    catch (err) {
        logger_1.logger.error("[PEDAGOGUE_TICKET_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

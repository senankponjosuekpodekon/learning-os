"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const rate_limit_1 = require("../lib/rate-limit");
const router = (0, express_1.Router)();
router.get("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const [tickets, modules] = await Promise.all([
            db_1.db.supportTicket.findMany({
                where: { userId: req.user?.userId },
                include: { responder: { select: { id: true, name: true, firstName: true } } },
                orderBy: { createdAt: "desc" },
            }),
            db_1.db.module.findMany({
                where: { isPublished: true },
                select: { id: true, title: true, code: true },
                orderBy: { order: "asc" },
            }),
        ]);
        res.json({ tickets, modules });
    }
    catch (err) {
        logger_1.logger.error("[support] list failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
const createSchema = zod_1.z.object({
    subject: zod_1.z.string().min(1),
    content: zod_1.z.string().min(1),
    question: zod_1.z.string().optional().nullable(),
    alreadyTried: zod_1.z.string().optional().nullable(),
    moduleId: zod_1.z.string().optional().nullable(),
    moduleCode: zod_1.z.string().optional().nullable(),
});
router.post("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const limiter = await (0, rate_limit_1.hitRateLimit)({ identifier: `support:${req.user.userId}`, limit: 5, windowMs: 60 * 60_000 });
        if (!limiter.ok) {
            res.status(429).json({ error: `Trop de tickets. Réessaie dans ${limiter.retryAfter}s.` });
            return;
        }
        const parsed = createSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Champs requis manquants." });
            return;
        }
        const { subject, content, question, alreadyTried, moduleId, moduleCode } = parsed.data;
        const ticket = await db_1.db.supportTicket.create({
            data: {
                userId: req.user.userId,
                subject,
                content,
                question: question || null,
                alreadyTried: alreadyTried || null,
                moduleId: moduleId || null,
                moduleCode: moduleCode || null,
            },
        });
        res.status(201).json({ ticket });
    }
    catch (err) {
        logger_1.logger.error("[support] create failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

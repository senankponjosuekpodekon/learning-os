"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const postSchema = zod_1.z.object({
    promoId: zod_1.z.string().min(1),
    content: zod_1.z.string().min(1),
    parentId: zod_1.z.string().optional().nullable(),
});
router.post("/post", auth_1.authMiddleware, async (req, res) => {
    try {
        const parsed = postSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Contenu invalide." });
            return;
        }
        const { promoId, content, parentId } = parsed.data;
        const post = await db_1.db.forumPost.create({
            data: {
                promoId,
                userId: req.user.userId,
                content,
                parentId: parentId || null,
            },
            include: {
                user: { select: { id: true, name: true, firstName: true } },
                replies: {
                    include: { user: { select: { id: true, name: true, firstName: true } } },
                    orderBy: { createdAt: "asc" },
                },
            },
        });
        res.status(201).json(post);
    }
    catch (err) {
        logger_1.logger.error("[forum] post failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

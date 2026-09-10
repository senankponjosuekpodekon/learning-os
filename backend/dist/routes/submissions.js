"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const createSchema = zod_1.z.object({
    moduleId: zod_1.z.string().min(1),
    content: zod_1.z.string().optional().nullable(),
    githubUrl: zod_1.z.string().optional().nullable(),
});
router.post("/create", auth_1.authMiddleware, async (req, res) => {
    try {
        const parsed = createSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const { moduleId, content, githubUrl } = parsed.data;
        const submission = await db_1.db.submission.create({
            data: {
                userId: req.user.userId,
                moduleId,
                content: content || null,
                githubUrl: githubUrl || null,
                status: "PENDING",
            },
        });
        res.status(201).json({ submission });
    }
    catch (err) {
        logger_1.logger.error("[submissions] create failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
exports.default = router;

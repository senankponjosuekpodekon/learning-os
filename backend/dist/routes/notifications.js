"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
router.get("/", auth_1.authMiddleware, async (req, res) => {
    try {
        const notifications = await db_1.db.notification.findMany({
            where: { userId: req.user.userId },
            orderBy: { createdAt: "desc" },
            take: 50,
        });
        const unreadCount = await db_1.db.notification.count({
            where: { userId: req.user.userId, readAt: null },
        });
        res.json({ notifications, unreadCount });
    }
    catch (err) {
        logger_1.logger.error("[NOTIFICATIONS_GET]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.patch("/", auth_1.authMiddleware, async (req, res) => {
    try {
        await db_1.db.notification.updateMany({
            where: { userId: req.user.userId, readAt: null },
            data: { readAt: new Date() },
        });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[NOTIFICATIONS_PATCH]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.get("/stream", auth_1.authMiddleware, (req, res) => {
    res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
    });
    const send = (data) => {
        try {
            res.write(`data: ${JSON.stringify(data)}\n\n`);
        }
        catch {
            clearInterval(interval);
        }
    };
    send({ type: "connected", userId: req.user.userId });
    let lastCheck = new Date();
    const interval = setInterval(async () => {
        try {
            const notifications = await db_1.db.notification.findMany({
                where: { userId: req.user.userId, createdAt: { gt: lastCheck } },
                orderBy: { createdAt: "asc" },
            });
            if (notifications.length > 0) {
                lastCheck = notifications[notifications.length - 1].createdAt;
                send({ type: "notifications", notifications });
            }
        }
        catch (err) {
            logger_1.logger.error("[SSE_NOTIFICATIONS]", { error: err instanceof Error ? err.message : String(err) });
        }
    }, 5000);
    const close = () => {
        clearInterval(interval);
        res.end();
    };
    req.on("close", close);
    setTimeout(close, 300000);
});
exports.default = router;

"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const jwt_1 = require("../lib/jwt");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
router.post("/login", async (req, res) => {
    try {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Email ou mot de passe invalide" });
            return;
        }
        const { email, password } = parsed.data;
        const user = await db_1.db.user.findUnique({
            where: { email },
            include: { accounts: { where: { provider: "credentials" } } },
        });
        if (!user || !user.isActive) {
            res.status(401).json({ error: "Email ou mot de passe incorrect" });
            return;
        }
        const account = user.accounts[0];
        if (!account?.access_token) {
            res.status(401).json({ error: "Email ou mot de passe incorrect" });
            return;
        }
        const valid = await bcryptjs_1.default.compare(password, account.access_token);
        if (!valid) {
            res.status(401).json({ error: "Email ou mot de passe incorrect" });
            return;
        }
        const token = (0, jwt_1.signToken)({ userId: user.id, email: user.email, role: user.role });
        logger_1.logger.info("[auth] login success", { userId: user.id, email: user.email });
        res.json({
            token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                companyId: user.companyId,
            },
        });
    }
    catch (err) {
        logger_1.logger.error("[auth] login failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
router.get("/me", auth_1.authMiddleware, async (req, res) => {
    try {
        const user = await db_1.db.user.findUnique({
            where: { id: req.user?.userId },
            select: { id: true, email: true, name: true, role: true, companyId: true },
        });
        if (!user) {
            res.status(404).json({ error: "User not found" });
            return;
        }
        res.json({ user });
    }
    catch (err) {
        logger_1.logger.error("[auth] /me failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
exports.default = router;

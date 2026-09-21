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
const rate_limit_1 = require("../lib/rate-limit");
const email_1 = require("../lib/email");
function clientIp(req) {
    const fwd = req.headers["x-forwarded-for"];
    if (typeof fwd === "string")
        return fwd.split(",")[0]?.trim() ?? "unknown";
    return "unknown";
}
const router = (0, express_1.Router)();
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
const registerSchema = zod_1.z.object({
    firstName: zod_1.z.string().min(1),
    lastName: zod_1.z.string().min(1),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    currentJob: zod_1.z.string().optional().nullable(),
    weeklyHours: zod_1.z.string().optional().nullable(),
    language: zod_1.z.enum(["FR", "EN"]).default("FR"),
    trackType: zod_1.z.string().optional().nullable(),
    funding: zod_1.z.string().optional().nullable(),
});
router.post("/login", async (req, res) => {
    try {
        const limiter = await (0, rate_limit_1.hitRateLimit)({ identifier: `login:${clientIp(req)}`, limit: 10, windowMs: 60_000 });
        if (!limiter.ok) {
            res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` });
            return;
        }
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
        const isProd = process.env.NODE_ENV === "production";
        res.cookie("auth-token", token, {
            httpOnly: true,
            secure: isProd,
            sameSite: isProd ? "none" : "lax",
            path: "/",
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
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
router.post("/register", async (req, res) => {
    try {
        const limiter = await (0, rate_limit_1.hitRateLimit)({ identifier: `register:${clientIp(req)}`, limit: 5, windowMs: 60_000 });
        if (!limiter.ok) {
            res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` });
            return;
        }
        const parsed = registerSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Champs requis manquants ou invalides." });
            return;
        }
        const { firstName, lastName, email, password, currentJob, weeklyHours, language } = parsed.data;
        const existing = await db_1.db.user.findUnique({ where: { email } });
        if (existing) {
            res.status(409).json({ error: "Un compte existe déjà avec cet email." });
            return;
        }
        const hashedPassword = await bcryptjs_1.default.hash(password, 12);
        const user = await db_1.db.user.create({
            data: {
                email,
                firstName,
                lastName,
                name: `${firstName} ${lastName}`,
                currentJob: currentJob || null,
                weeklyHours: weeklyHours ? parseInt(weeklyHours) : null,
                language,
                accounts: {
                    create: {
                        type: "credentials",
                        provider: "credentials",
                        providerAccountId: email,
                        access_token: hashedPassword,
                    },
                },
            },
        });
        logger_1.logger.info("[auth] register success", { userId: user.id, email: user.email });
        res.status(201).json({ success: true, userId: user.id });
    }
    catch (err) {
        logger_1.logger.error("[auth] register failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
router.post("/logout", (_req, res) => {
    res.clearCookie("auth-token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        path: "/",
    });
    res.json({ ok: true });
});
router.get("/dashboard", auth_1.authMiddleware, async (req, res) => {
    res.json({
        message: "Données dashboard",
        user: req.user,
        stats: { completedModules: 0, gpa: 0 },
    });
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
const forgotPasswordSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
});
router.post("/forgot-password", async (req, res) => {
    try {
        const limiter = await (0, rate_limit_1.hitRateLimit)({ identifier: `forgot-password:${clientIp(req)}`, limit: 5, windowMs: 60 * 60_000 });
        if (!limiter.ok) {
            res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` });
            return;
        }
        const parsed = forgotPasswordSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Email invalide." });
            return;
        }
        const { email } = parsed.data;
        const user = await db_1.db.user.findUnique({
            where: { email },
            select: { id: true, email: true, name: true },
        });
        if (!user) {
            // On renvoie quand même un succès pour ne pas divulguer l'existence du compte.
            res.json({ success: true });
            return;
        }
        const resetToken = (0, jwt_1.signResetToken)({ userId: user.id, email: user.email });
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const resetUrl = `${appUrl}/auth/reset-password?token=${encodeURIComponent(resetToken)}`;
        const result = await (0, email_1.sendPasswordResetEmail)({
            to: user.email,
            name: user.name,
            resetUrl,
            userId: user.id,
        });
        if (!result.success) {
            res.status(503).json({ error: "Impossible d'envoyer l'email. Réessaie plus tard." });
            return;
        }
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[auth] forgot-password failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
const resetPasswordSchema = zod_1.z.object({
    token: zod_1.z.string().min(1),
    password: zod_1.z.string().min(8),
});
router.post("/reset-password", async (req, res) => {
    try {
        const limiter = await (0, rate_limit_1.hitRateLimit)({ identifier: `reset-password:${clientIp(req)}`, limit: 5, windowMs: 60 * 60_000 });
        if (!limiter.ok) {
            res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` });
            return;
        }
        const parsed = resetPasswordSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides. Le mot de passe doit faire au moins 8 caractères." });
            return;
        }
        let payload;
        try {
            payload = (0, jwt_1.verifyResetToken)(parsed.data.token);
            if (payload.type !== "password-reset")
                throw new Error("Invalid token type");
        }
        catch {
            res.status(400).json({ error: "Lien de réinitialisation invalide ou expiré." });
            return;
        }
        const user = await db_1.db.user.findUnique({
            where: { id: payload.userId },
            include: { accounts: { where: { provider: "credentials" } } },
        });
        if (!user || user.email !== payload.email) {
            res.status(400).json({ error: "Lien de réinitialisation invalide." });
            return;
        }
        const account = user.accounts[0];
        if (!account) {
            res.status(400).json({ error: "Ce compte ne peut pas réinitialiser son mot de passe." });
            return;
        }
        const hashedPassword = await bcryptjs_1.default.hash(parsed.data.password, 12);
        await db_1.db.account.update({
            where: { id: account.id },
            data: { access_token: hashedPassword },
        });
        logger_1.logger.info("[auth] password reset success", { userId: user.id });
        res.json({ success: true });
    }
    catch (err) {
        logger_1.logger.error("[auth] reset-password failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur" });
    }
});
exports.default = router;

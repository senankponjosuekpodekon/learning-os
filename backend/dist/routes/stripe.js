"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stripeWebhook = stripeWebhook;
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const stripe_1 = require("../lib/stripe");
const email_1 = require("../lib/email");
const router = (0, express_1.Router)();
const checkoutSchema = zod_1.z.object({
    plan: zod_1.z.string().default("MONTHLY"),
    trackId: zod_1.z.string().optional().nullable(),
});
router.post("/checkout", auth_1.authMiddleware, async (req, res) => {
    try {
        if (!stripe_1.stripe) {
            res.status(503).json({ error: "Paiement désactivé (Stripe non configuré)." });
            return;
        }
        const parsed = checkoutSchema.safeParse(req.body);
        const plan = (parsed.success ? parsed.data.plan : "MONTHLY");
        const trackId = parsed.success ? parsed.data.trackId : null;
        const planConfig = stripe_1.PLANS[plan];
        if (!planConfig) {
            res.status(400).json({ error: "Plan inconnu." });
            return;
        }
        const appUrl = process.env.APP_URL ?? "http://localhost:3000";
        const checkoutSession = await stripe_1.stripe.checkout.sessions.create({
            mode: "subscription",
            payment_method_types: ["card"],
            customer_email: req.user.email ?? undefined,
            metadata: {
                userId: req.user.userId,
                plan,
                trackId: trackId ?? "",
            },
            line_items: [
                {
                    price_data: {
                        currency: "eur",
                        product_data: {
                            name: planConfig.name,
                            description: "Accès illimité à tous les modules, IA Review, certificat inclus.",
                            images: [`${appUrl}/og-image.png`],
                        },
                        unit_amount: planConfig.amount,
                        recurring: { interval: planConfig.interval },
                    },
                    quantity: 1,
                },
            ],
            success_url: `${appUrl}/dashboard?payment=success`,
            cancel_url: `${appUrl}/pricing?payment=cancelled`,
            locale: "fr",
            allow_promotion_codes: true,
        });
        res.json({ url: checkoutSession.url });
    }
    catch (err) {
        logger_1.logger.error("[STRIPE_CHECKOUT]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur création session." });
    }
});
// ─── Webhook (body brut requis pour vérifier la signature) ────────────────────
async function stripeWebhook(req, res) {
    const body = req.body;
    const sig = req.headers["stripe-signature"];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!sig || !webhookSecret || !stripe_1.stripe) {
        res.status(400).json({ error: "Signature manquante." });
        return;
    }
    let event;
    try {
        event = stripe_1.stripe.webhooks.constructEvent(body, sig, webhookSecret);
    }
    catch (err) {
        logger_1.logger.error("[STRIPE_WEBHOOK] Signature invalide", { error: err instanceof Error ? err.message : String(err) });
        res.status(400).json({ error: "Signature invalide." });
        return;
    }
    try {
        switch (event.type) {
            case "checkout.session.completed": {
                const session = event.data.object;
                const { userId, trackId } = session.metadata ?? {};
                if (!userId)
                    break;
                await db_1.db.user.update({
                    where: { id: userId },
                    data: { isActive: true },
                });
                let track = null;
                if (trackId) {
                    const existing = await db_1.db.enrollment.findUnique({
                        where: { userId_trackId: { userId, trackId } },
                    });
                    if (!existing) {
                        track = await db_1.db.track.findUnique({
                            where: { id: trackId },
                            include: { levels: { orderBy: { order: "asc" }, take: 1, include: { modules: { where: { isPublished: true }, orderBy: { order: "asc" }, take: 1 } } } },
                        });
                        if (track) {
                            const enrollment = await db_1.db.enrollment.create({
                                data: { userId, trackId, isActive: true },
                            });
                            const firstModule = track.levels[0]?.modules[0];
                            if (firstModule) {
                                await db_1.db.moduleProgress.create({
                                    data: {
                                        enrollmentId: enrollment.id,
                                        moduleId: firstModule.id,
                                        status: "UNLOCKED",
                                        unlockedAt: new Date(),
                                        deadline: computeDeadline(new Date()),
                                    },
                                });
                            }
                            await db_1.db.gPA.create({ data: { enrollmentId: enrollment.id, currentGpa: 0 } });
                            await db_1.db.seriousnessScore.create({ data: { enrollmentId: enrollment.id } });
                        }
                    }
                }
                const welcomeUser = await db_1.db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, firstName: true } });
                const firstMod = track?.levels[0]?.modules[0];
                if (welcomeUser?.email && firstMod) {
                    void (0, email_1.sendWelcomeEmail)({
                        to: welcomeUser.email,
                        name: welcomeUser.firstName ?? welcomeUser.name ?? "Apprenant",
                        trackName: track?.name ?? "",
                        firstModuleTitle: firstMod.title,
                        firstModuleCode: firstMod.code,
                    }).catch((err) => logger_1.logger.error("[WELCOME_EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }));
                }
                logger_1.logger.info("[STRIPE] Paiement confirmé", { userId, trackId: trackId ?? "none" });
                break;
            }
            case "customer.subscription.deleted": {
                const sub = event.data.object;
                logger_1.logger.info("[STRIPE] Abonnement annulé", { customerId: sub.customer });
                break;
            }
            default:
                break;
        }
        res.json({ received: true });
    }
    catch (err) {
        logger_1.logger.error("[STRIPE_WEBHOOK_ERROR]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur traitement webhook." });
    }
}
function computeDeadline(from) {
    const d = new Date(from);
    d.setHours(22, 42, 0, 0);
    if (d <= from)
        d.setDate(d.getDate() + 1);
    return d;
}
exports.default = router;

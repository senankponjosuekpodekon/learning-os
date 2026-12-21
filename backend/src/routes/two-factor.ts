import { Router } from "express"
import bcrypt from "bcryptjs"
import QRCode from "qrcode"
import { z } from "zod"
import { db } from "../lib/db"
import { logger } from "../lib/logger"
import { audit } from "../lib/audit"
import { hitRateLimit } from "../lib/rate-limit"
import { authMiddleware } from "../middleware/auth"
import { decryptSecret, encryptSecret, generateTotpSecret, otpauthUrl, verifyTotp } from "../lib/totp"

const router = Router()
router.use(authMiddleware)

const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/), password: z.string().optional() })

async function limited(userId: string): Promise<boolean> {
  const r = await hitRateLimit({ identifier: `2fa:${userId}`, limit: 10, windowMs: 15 * 60_000 })
  return !r.ok
}

router.get("/status", async (req, res) => {
  const user = await db.user.findUnique({ where: { id: req.user!.userId }, select: { totpEnabledAt: true } })
  res.json({ enabled: Boolean(user?.totpEnabledAt) })
})

// Étape 1 : génère un secret (non actif tant qu'un code n'a pas été validé).
router.post("/setup", async (req, res) => {
  try {
    const user = await db.user.findUnique({ where: { id: req.user!.userId }, select: { email: true, totpEnabledAt: true } })
    if (!user) {
      res.status(404).json({ error: "Compte introuvable." })
      return
    }
    if (user.totpEnabledAt) {
      res.status(409).json({ error: "La double authentification est déjà activée." })
      return
    }
    const secret = generateTotpSecret()
    await db.user.update({ where: { id: req.user!.userId }, data: { totpSecret: encryptSecret(secret), totpLastStep: null } })
    const url = otpauthUrl(secret, user.email)
    res.json({ secret, otpauthUrl: url, qrDataUrl: await QRCode.toDataURL(url) })
  } catch (err) {
    logger.error("[2fa] setup failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Étape 2 : confirme avec un code, active la 2FA.
router.post("/enable", async (req, res) => {
  try {
    if (await limited(req.user!.userId)) {
      res.status(429).json({ error: "Trop de tentatives." })
      return
    }
    const parsed = codeSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Code invalide." })
      return
    }
    const user = await db.user.findUnique({ where: { id: req.user!.userId }, select: { totpSecret: true, totpEnabledAt: true } })
    if (!user?.totpSecret || user.totpEnabledAt) {
      res.status(400).json({ error: "Aucune configuration en cours." })
      return
    }
    const step = verifyTotp(decryptSecret(user.totpSecret), parsed.data.code)
    if (step === null) {
      res.status(400).json({ error: "Code incorrect." })
      return
    }
    await db.user.update({ where: { id: req.user!.userId }, data: { totpEnabledAt: new Date(), totpLastStep: step } })
    audit(req, "2fa.enabled")
    res.json({ enabled: true })
  } catch (err) {
    logger.error("[2fa] enable failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Désactivation : exige un code valide ET le mot de passe (si le compte en a un).
router.post("/disable", async (req, res) => {
  try {
    if (await limited(req.user!.userId)) {
      res.status(429).json({ error: "Trop de tentatives." })
      return
    }
    const parsed = codeSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Code invalide." })
      return
    }
    const user = await db.user.findUnique({
      where: { id: req.user!.userId },
      select: { totpSecret: true, totpEnabledAt: true, totpLastStep: true, accounts: { where: { provider: "credentials" }, select: { access_token: true } } },
    })
    if (!user?.totpSecret || !user.totpEnabledAt) {
      res.status(400).json({ error: "La double authentification n'est pas activée." })
      return
    }
    const hash = user.accounts[0]?.access_token
    if (hash && !(parsed.data.password && (await bcrypt.compare(parsed.data.password, hash)))) {
      res.status(403).json({ error: "Mot de passe incorrect." })
      return
    }
    if (verifyTotp(decryptSecret(user.totpSecret), parsed.data.code, user.totpLastStep) === null) {
      res.status(400).json({ error: "Code incorrect." })
      return
    }
    await db.user.update({ where: { id: req.user!.userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null } })
    audit(req, "2fa.disabled")
    res.json({ enabled: false })
  } catch (err) {
    logger.error("[2fa] disable failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router

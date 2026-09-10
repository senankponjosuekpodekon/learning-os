import { Router } from "express"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { db } from "../lib/db"
import { signToken } from "../lib/jwt"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

router.post("/login", async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Email ou mot de passe invalide" })
      return
    }

    const { email, password } = parsed.data

    const user = await db.user.findUnique({
      where: { email },
      include: { accounts: { where: { provider: "credentials" } } },
    })

    if (!user || !user.isActive) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const account = user.accounts[0]
    if (!account?.access_token) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const valid = await bcrypt.compare(password, account.access_token)
    if (!valid) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const token = signToken({ userId: user.id, email: user.email, role: user.role })

    logger.info("[auth] login success", { userId: user.id, email: user.email })

    const isProd = process.env.NODE_ENV === "production"
    res.cookie("auth-token", token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        companyId: user.companyId,
      },
    })
  } catch (err) {
    logger.error("[auth] login failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

router.post("/logout", (_req, res) => {
  res.clearCookie("auth-token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  })
  res.json({ ok: true })
})

router.get("/dashboard", authMiddleware, async (req, res) => {
  res.json({
    message: "Données dashboard",
    user: req.user,
    stats: { completedModules: 0, gpa: 0 },
  })
})

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await db.user.findUnique({
      where: { id: req.user?.userId },
      select: { id: true, email: true, name: true, role: true, companyId: true },
    })

    if (!user) {
      res.status(404).json({ error: "User not found" })
      return
    }

    res.json({ user })
  } catch (err) {
    logger.error("[auth] /me failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

export default router

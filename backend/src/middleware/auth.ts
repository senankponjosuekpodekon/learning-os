import type { Request, Response, NextFunction } from "express"
import { verifyToken } from "../lib/jwt"
import type { TokenPayload } from "../lib/jwt"
import { db } from "../lib/db"
import { logger } from "../lib/logger"

declare global {
  namespace Express {
    interface User extends TokenPayload {}
  }
}

function readCookieToken(req: Request): string | undefined {
  const cookieHeader = req.headers.cookie || ""
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("auth-token="))
  return cookie?.split("=").slice(1).join("=")
}

// ── État utilisateur frais ────────────────────────────────────────────────────
// Le JWT est valable 7j : sans check DB, un compte désactivé ou un rôle
// rétrogradé (admin → learner) conserverait ses droits jusqu'à l'expiration.
// Cache 60s : staleness acceptable vs. un lookup DB par requête.
const USER_STATE_TTL_MS = 60_000
const userStateCache = new Map<string, { isActive: boolean; role: string; expiresAt: number }>()

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of userStateCache) {
    if (entry.expiresAt < now) userStateCache.delete(key)
  }
}, USER_STATE_TTL_MS).unref()

async function getFreshUserState(userId: string): Promise<{ isActive: boolean; role: string } | null> {
  const cached = userStateCache.get(userId)
  if (cached && cached.expiresAt > Date.now()) return cached

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isActive: true, role: true },
  })
  if (!user) return null

  const state = { isActive: user.isActive, role: user.role, expiresAt: Date.now() + USER_STATE_TTL_MS }
  userStateCache.set(userId, state)
  return state
}

/** Invalide le cache d'état d'un user (à appeler après désactivation/changement de rôle). */
export function invalidateUserState(userId: string): void {
  userStateCache.delete(userId)
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : readCookieToken(req)

  if (!token) {
    res.status(401).json({ error: "Missing token" })
    return
  }

  void (async () => {
    try {
      const payload = verifyToken(token)
      const fresh = await getFreshUserState(payload.userId)
      if (!fresh || !fresh.isActive) {
        res.status(401).json({ error: "Compte introuvable ou désactivé." })
        return
      }
      // Le rôle courant (DB) prévaut sur celui figé dans le token.
      req.user = { ...payload, role: fresh.role }
      next()
    } catch (err) {
      if (err instanceof Error && (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError")) {
        res.status(401).json({ error: "Invalid token" })
        return
      }
      logger.error("[auth] user state lookup failed", { error: err instanceof Error ? err.message : String(err) })
      res.status(500).json({ error: "Erreur serveur." })
    }
  })()
}

export function optionalAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : readCookieToken(req)

  if (token) {
    void (async () => {
      try {
        const payload = verifyToken(token)
        const fresh = await getFreshUserState(payload.userId)
        if (fresh?.isActive) req.user = { ...payload, role: fresh.role }
      } catch {
        // Token invalide : on continue sans user
      }
      next()
    })()
    return
  }

  next()
}

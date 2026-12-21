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
const userStateCache = new Map<string, { isActive: boolean; role: string; sessionsValidAfter: number; expiresAt: number }>()

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of userStateCache) {
    if (entry.expiresAt < now) userStateCache.delete(key)
  }
}, USER_STATE_TTL_MS).unref()

async function getFreshUserState(userId: string): Promise<{ isActive: boolean; role: string; sessionsValidAfter: number } | null> {
  const cached = userStateCache.get(userId)
  if (cached && cached.expiresAt > Date.now()) return cached

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isActive: true, role: true, sessionsValidAfter: true },
  })
  if (!user) return null

  const state = { isActive: user.isActive, role: user.role, sessionsValidAfter: user.sessionsValidAfter?.getTime() ?? 0, expiresAt: Date.now() + USER_STATE_TTL_MS }
  userStateCache.set(userId, state)
  return state
}

/** Invalide le cache d'état d'un user (à appeler après désactivation/changement de rôle). */
export function invalidateUserState(userId: string): void {
  userStateCache.delete(userId)
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

/**
 * Protection CSRF pour l'auth par cookie : une requête qui modifie l'état et qui n'utilise pas
 * un header Authorization doit venir d'une origine autorisée (si le navigateur envoie Origin).
 */
function cookieOriginAllowed(req: Request): boolean {
  if (SAFE_METHODS.has(req.method)) return true
  const origin = req.headers.origin
  if (!origin) return true
  const allowed = [process.env.FRONTEND_URL, process.env.APP_URL, process.env.CORS_ORIGINS]
    .filter(Boolean)
    .flatMap((v) => String(v).split(","))
    .map((v) => v.trim().replace(/\/$/, ""))
  if (allowed.length === 0) return process.env.NODE_ENV !== "production"
  return allowed.includes(origin)
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  const usesBearer = Boolean(header?.startsWith("Bearer "))
  const token = usesBearer ? header!.slice(7) : readCookieToken(req)
  if (!usesBearer && token && !cookieOriginAllowed(req)) {
    res.status(403).json({ error: "Origine non autorisée." })
    return
  }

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
      // Session révoquée (changement de mot de passe, « se déconnecter partout ») : token émis avant la limite.
      const issuedAtMs = ((payload as { iat?: number }).iat ?? 0) * 1000
      if (fresh.sessionsValidAfter && issuedAtMs < fresh.sessionsValidAfter) {
        res.status(401).json({ error: "Session expirée, reconnecte-toi." })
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
        const issuedAtMs = ((payload as { iat?: number }).iat ?? 0) * 1000
        if (fresh?.isActive && !(fresh.sessionsValidAfter && issuedAtMs < fresh.sessionsValidAfter)) {
          req.user = { ...payload, role: fresh.role }
        }
      } catch {
        // Token invalide : on continue sans user
      }
      next()
    })()
    return
  }

  next()
}

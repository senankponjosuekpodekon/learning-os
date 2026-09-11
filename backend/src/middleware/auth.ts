import type { Request, Response, NextFunction } from "express"
import { verifyToken } from "../lib/jwt"
import type { TokenPayload } from "../lib/jwt"

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload
    }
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

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : readCookieToken(req)

  if (!token) {
    res.status(401).json({ error: "Missing token" })
    return
  }

  try {
    req.user = verifyToken(token)
    next()
  } catch (err) {
    res.status(401).json({ error: "Invalid token" })
  }
}

export function optionalAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : readCookieToken(req)

  if (token) {
    try {
      req.user = verifyToken(token)
    } catch {
      // Token invalide : on continue sans user
    }
  }

  next()
}

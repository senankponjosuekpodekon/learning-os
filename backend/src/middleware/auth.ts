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

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined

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

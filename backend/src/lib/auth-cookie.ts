import type { Response, CookieOptions } from "express"

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

function cookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === "production"
  const configured = process.env.AUTH_COOKIE_SAMESITE
  // Mode proxy (API servie sous le domaine du frontend via rewrite) : "lax" suffit et protège mieux du CSRF.
  // Mode historique (API sur un autre domaine) : "none" requis en production.
  const sameSite: CookieOptions["sameSite"] =
    configured === "lax" || configured === "strict" || configured === "none" ? configured : isProd ? "none" : "lax"
  return { httpOnly: true, secure: isProd || sameSite === "none", sameSite, path: "/" }
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie("auth-token", token, { ...cookieOptions(), maxAge: MAX_AGE_MS })
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie("auth-token", cookieOptions())
}

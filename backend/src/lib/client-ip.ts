import type { Request } from "express"

/**
 * IP du client pour le rate limiting.
 * On utilise req.ip : avec `trust proxy` = 1 (app.ts), Express ne retient que l'entrée ajoutée par
 * notre reverse proxy. Lire soi-même la première valeur de X-Forwarded-For permettrait à un client
 * de choisir son identifiant de rate limit en forgeant l'en-tête.
 */
export function clientIp(req: Pick<Request, "ip">): string {
  return req.ip || "unknown"
}

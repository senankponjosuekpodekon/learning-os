import type { Request } from "express"
import { logger } from "./logger"

/**
 * Journal d'audit des actions sensibles (changement de rôle, suppressions admin…).
 * Écrit dans les logs structurés ; une table dédiée pourra le remplacer sans changer les appelants.
 */
export function audit(req: Pick<Request, "user" | "ip">, action: string, details: Record<string, unknown> = {}): void {
  logger.warn("[AUDIT]", {
    action,
    actorId: req.user?.userId,
    actorRole: req.user?.role,
    ip: req.ip,
    ...details,
  })
}

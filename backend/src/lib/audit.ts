import type { Request } from "express"
import type { Prisma } from "@prisma/client"
import { db } from "./db"
import { logger } from "./logger"

/**
 * Journal d'audit des actions sensibles (changement de rôle, suppressions admin, RGPD…).
 * Écrit dans les logs ET dans la table audit_logs. Ne bloque jamais la requête : une erreur d'écriture est loggée.
 */
export function audit(req: Pick<Request, "user" | "ip">, action: string, details: Record<string, unknown> = {}): void {
  const entry = { action, actorId: req.user?.userId, actorRole: req.user?.role, ip: req.ip, ...details }
  logger.warn("[AUDIT]", entry)
  void db.auditLog
    .create({
      data: {
        action,
        actorId: req.user?.userId ?? null,
        actorRole: req.user?.role ?? null,
        ip: req.ip ?? null,
        details: details as Prisma.InputJsonValue,
      },
    })
    .catch((err: unknown) => logger.error("[AUDIT] persist failed", { error: err instanceof Error ? err.message : String(err) }))
}

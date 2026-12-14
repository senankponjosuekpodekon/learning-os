// Jobs de génération IA asynchrones.
// Élimine le timeout ~100s de Cloudflare sur Render : la requête HTTP crée le job
// et répond immédiatement ; le client poll GET /jobs/:id.
// Exécution in-process (Render = instance unique) avec statut persisté en base :
// un restart perd l'exécution en cours, qui est alors marquée FAILED au boot suivant (à faire côté janitor si besoin).

import { Prisma } from "@prisma/client"
import { db } from "./db"
import { logger } from "./logger"

type JobRunner = (input: Record<string, unknown>) => Promise<unknown>

const runners = new Map<string, JobRunner>()

export function registerJobRunner(type: string, runner: JobRunner) {
  runners.set(type, runner)
}

export async function createGenerationJob(type: string, input: Record<string, unknown>, createdById: string) {
  const job = await db.generationJob.create({
    data: { type, input: input as Prisma.InputJsonValue, createdById },
  })
  // Fire-and-forget : l'event loop Node poursuit le traitement après la réponse HTTP.
  void runGenerationJob(job.id).catch((err) => {
    logger.error("[GENJOB] unhandled", { jobId: job.id, error: err instanceof Error ? err.message : String(err) })
  })
  return job
}

export async function runGenerationJob(jobId: string) {
  const job = await db.generationJob.findUnique({ where: { id: jobId } })
  if (!job || job.status !== "PENDING") return

  const runner = runners.get(job.type)
  if (!runner) {
    await db.generationJob.update({
      where: { id: jobId },
      data: { status: "FAILED", error: `Aucun runner pour le type « ${job.type} ».`, finishedAt: new Date() },
    })
    return
  }

  await db.generationJob.update({ where: { id: jobId }, data: { status: "RUNNING" } })
  try {
    const result = await runner(job.input as Record<string, unknown>)
    await db.generationJob.update({
      where: { id: jobId },
      data: { status: "SUCCEEDED", result: result as Prisma.InputJsonValue, finishedAt: new Date() },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.error("[GENJOB] failed", { jobId, type: job.type, error: message })
    await db.generationJob.update({
      where: { id: jobId },
      data: { status: "FAILED", error: message, finishedAt: new Date() },
    })
  }
}

// Au boot : les jobs restés RUNNING/PENDING d'un process tué sont marqués FAILED
// (le client peut relancer — l'input est conservé).
export async function failStaleGenerationJobs() {
  try {
    const stale = await db.generationJob.updateMany({
      where: { status: { in: ["PENDING", "RUNNING"] } },
      data: { status: "FAILED", error: "Interrompu par un redémarrage du serveur. Relancez la génération.", finishedAt: new Date() },
    })
    if (stale.count > 0) {
      logger.warn("[GENJOB] stale jobs failed at boot", { count: stale.count })
    }
  } catch (err) {
    logger.warn("[GENJOB] cleanup skipped", { error: err instanceof Error ? err.message : String(err) })
  }
}

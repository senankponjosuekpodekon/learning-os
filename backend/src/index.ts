import { failStaleGenerationJobs } from "./lib/generation-jobs"
import "dotenv/config"
import "./lib/sentry"
import { app } from "./app"
import { db } from "./lib/db"
import { closeCertificateBrowser } from "./lib/certificate"
import { reapStaleSubmissions } from "./lib/submission-processor"
import { logger } from "./lib/logger"
import { checkUrlConfig } from "./lib/urls"

const port = Number(process.env.PORT) || 3000

void failStaleGenerationJobs()

checkUrlConfig()

const server = app.listen(port, "0.0.0.0", () => {
  logger.info("[backend] started", { port, env: process.env.NODE_ENV })
})

// Les soumissions figées en CORRECTING (restart/deploy pendant le traitement
// in-process) sont marquées FAILED : au boot puis toutes les 5 minutes.
reapStaleSubmissions().catch((err) => logger.error("[REAPER]", { error: String(err) }))
const reaperInterval = setInterval(() => {
  reapStaleSubmissions().catch((err) => logger.error("[REAPER]", { error: String(err) }))
}, 5 * 60_000)
reaperInterval.unref()

async function shutdown(signal: string) {
  logger.info("[backend] shutdown", { signal })
  await closeCertificateBrowser().catch(() => null)
  await db.$disconnect().catch(() => null)
  server.close(() => process.exit(0))
}

process.on("SIGTERM", () => shutdown("SIGTERM"))
process.on("SIGINT", () => shutdown("SIGINT"))

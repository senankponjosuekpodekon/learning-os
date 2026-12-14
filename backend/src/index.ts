import { failStaleGenerationJobs } from "./lib/generation-jobs"
import "dotenv/config"
import "./lib/sentry"
import { app } from "./app"
import { db } from "./lib/db"
import { closeCertificateBrowser } from "./lib/certificate"
import { logger } from "./lib/logger"

const port = Number(process.env.PORT) || 3000

void failStaleGenerationJobs()

const server = app.listen(port, "0.0.0.0", () => {
  logger.info("[backend] started", { port, env: process.env.NODE_ENV })
})

async function shutdown(signal: string) {
  logger.info("[backend] shutdown", { signal })
  await closeCertificateBrowser().catch(() => null)
  await db.$disconnect().catch(() => null)
  server.close(() => process.exit(0))
}

process.on("SIGTERM", () => shutdown("SIGTERM"))
process.on("SIGINT", () => shutdown("SIGINT"))

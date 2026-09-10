import { logger } from "@/lib/logger"

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    logger.info("[INSTRUMENTATION] Node runtime registered")

    // Placeholders for Sentry / OpenTelemetry integration.
    // Example Sentry init (requires @sentry/nextjs):
    // Sentry.init({ dsn: process.env.SENTRY_DSN, environment: process.env.ENVIRONMENT })
  }
}

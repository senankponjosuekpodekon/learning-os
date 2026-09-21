import { logger } from "@/lib/logger"

export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    logger.info("[INSTRUMENTATION] Node runtime registered")

    // Placeholders for Sentry / OpenTelemetry integration.
    // Example Sentry init (requires @sentry/nextjs):
    // Sentry.init({ dsn: process.env.SENTRY_DSN, environment: process.env.ENVIRONMENT })
  }
}

export function onRequestError(
  error: unknown,
  errorRequest: { path: string; method: string },
  errorContext: { routePath: string; routeType: string }
) {
  logger.error("[INSTRUMENTATION] Unhandled server error", {
    error,
    path: errorRequest.path,
    method: errorRequest.method,
    routePath: errorContext.routePath,
    routeType: errorContext.routeType,
  })
}

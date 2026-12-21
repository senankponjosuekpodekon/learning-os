import * as Sentry from "@sentry/nextjs"

Sentry.init({
  sendDefaultPii: false,
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
})

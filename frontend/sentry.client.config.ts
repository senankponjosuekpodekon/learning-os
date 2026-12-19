import * as Sentry from "@sentry/nextjs"

Sentry.init({
  sendDefaultPii: false,
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: Number(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
})

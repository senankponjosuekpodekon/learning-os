import * as Sentry from "@sentry/node"
import { scrub } from "./scrub"

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
    profilesSampleRate: 0.2,
    sendDefaultPii: false,
    // Pas de corps de requête, de cookies ni d'en-têtes d'auth, emails masqués dans les extras.
    beforeSend(event) {
      if (event.request) {
        delete event.request.cookies
        delete event.request.data
        if (event.request.headers) delete (event.request.headers as Record<string, unknown>)["authorization"]
        if (event.request.headers) delete (event.request.headers as Record<string, unknown>)["cookie"]
      }
      if (event.extra) event.extra = scrub(event.extra)
      return event
    },
  })
}

export { Sentry }

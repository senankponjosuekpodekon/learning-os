import { logger } from "./logger"

const strip = (v: string) => v.trim().replace(/\/+$/, "")

/** URL publique du FRONTEND : liens des emails, redirections OAuth/Stripe, vérification des certificats. */
export function appUrl(): string {
  return strip(process.env.APP_URL ?? "http://localhost:3000")
}

/** URL publique du BACKEND : callback Google (doit correspondre exactement à l'URI autorisée dans la console Google). */
export function backendUrl(): string {
  return strip(process.env.BACKEND_URL ?? "http://localhost:3000")
}

/** À appeler au démarrage : signale en production les URLs manquantes, locales ou issues de l'ancien hébergement. */
export function checkUrlConfig(): void {
  if (process.env.NODE_ENV !== "production") return
  const vars = { APP_URL: process.env.APP_URL, FRONTEND_URL: process.env.FRONTEND_URL, BACKEND_URL: process.env.BACKEND_URL }
  for (const [name, value] of Object.entries(vars)) {
    if (!value) logger.error(`[config] ${name} manquant en production`)
    else if (/localhost|127\\.0\\.0\\.1|onrender\\.com|vercel\\.app/.test(value)) logger.error(`[config] ${name} pointe vers un ancien ou faux hôte : ${value}`)
    else if (!value.startsWith("https://") && name !== "FRONTEND_URL") logger.error(`[config] ${name} doit être en https : ${value}`)
  }
}

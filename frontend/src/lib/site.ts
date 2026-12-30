/** URL publique du frontend (sans slash final). Définie par NEXT_PUBLIC_APP_URL au build. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3002").replace(/\/+$/, "")

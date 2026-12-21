import path from "node:path"
import { fileURLToPath } from "node:url"
import { withSentryConfig } from "@sentry/nextjs/config"
import createNextIntlPlugin from "next-intl/plugin"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const withNextIntl = createNextIntlPlugin("./i18n.ts")

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Anciennes URLs préfixées locale → racine (localePrefix: "never" dans i18n/routing).
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: false, locale: false },
      { source: "/en/:path*", destination: "/:path*", permanent: false, locale: false },
      { source: "/fr", destination: "/", permanent: false, locale: false },
      { source: "/fr/:path*", destination: "/:path*", permanent: false, locale: false },
    ]
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  // Mode proxy : le navigateur appelle /backend/* (même domaine) → API. Permet un cookie httpOnly sans domaine partagé.
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_PROXY !== "true") return []
    const api = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000").replace(/\/$/, "")
    return [{ source: "/backend/:path*", destination: `${api}/:path*` }]
  },
  async headers() {
    // Isolation cross-origin requise par WebContainers (SharedArrayBuffer).
    const projectWorkspaceHeaders = [
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
    ]
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    ]
    // CSP complète en mode Report-Only d'abord : observer les violations (console navigateur) puis passer
    // la clé en "Content-Security-Policy" une fois propre. 'unsafe-inline' est requis par les scripts inline de Next.js
    // tant qu'on n'utilise pas de nonce (rendu dynamique).
    const api = process.env.NEXT_PUBLIC_API_URL || ""
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://js.stripe.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      `connect-src 'self' ${api} https://*.sentry.io https://api.stripe.com`,
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; ")
    return [
      // Isolation COOP/COEP scopée aux workspaces de guided projects (WebContainers/SharedArrayBuffer) —
      // appliquée globalement elle casserait OAuth et les ressources externes du reste du site.
      { source: "/dashboard/projects/:path*", headers: [...security, ...projectWorkspaceHeaders, { key: "Content-Security-Policy-Report-Only", value: csp }] },
      { source: "/:path*", headers: [...security, { key: "Content-Security-Policy-Report-Only", value: csp }] },
    ]
  },
  turbopack: {
    root: __dirname,
  },
}

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
})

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
  turbopack: {
    root: __dirname,
  },
}

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
})

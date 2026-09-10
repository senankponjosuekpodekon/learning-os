import NextAuth from "next-auth"
import { PrismaAdapter } from "@auth/prisma-adapter"
import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"

const rawSecret =
  process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET

function deriveAuthUrl(): string | undefined {
  const renderExternalUrl = process.env.RENDER_EXTERNAL_URL?.trim().replace(/\/$/g, "")
  if (renderExternalUrl) return renderExternalUrl

  const renderHostname = process.env.RENDER_EXTERNAL_HOSTNAME?.trim()
  if (renderHostname) return `https://${renderHostname}`

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/g, "")
  if (appUrl) return appUrl

  return undefined
}

if (!process.env.AUTH_URL && !process.env.NEXTAUTH_URL) {
  const authUrl = deriveAuthUrl()
  if (authUrl) {
    process.env.AUTH_URL = authUrl
    logger.info(`[AUTH] AUTH_URL auto-détecté : ${authUrl}`)
  }
}

const isBuild = process.argv.some((arg) => arg.includes("build"))

let authSecret = rawSecret

if (!authSecret) {
  if (process.env.NODE_ENV === "production" && !isBuild) {
    throw new Error(
      "AUTH_SECRET (ou NEXTAUTH_SECRET) doit être défini en production. " +
        "Ajoute-le dans le dashboard Render et redéploie."
    )
  }

  authSecret = "build-placeholder-secret"
  logger.warn(
    "[AUTH] AUTH_SECRET/NEXTAUTH_SECRET non défini. " +
      "Utilisation d'un placeholder temporaire. " +
      "Définis le secret dans Render pour la production."
  )
}

const googleClientId = process.env.GOOGLE_CLIENT_ID
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET

const providers = [
  Credentials({
    name: "credentials",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Mot de passe", type: "password" },
    },
    async authorize(credentials) {
      try {
        if (!credentials?.email || !credentials?.password) return null

        const user = await db.user.findUnique({
          where: { email: credentials.email as string },
        })

        if (!user || !user.isActive) return null

        const account = await db.account.findFirst({
          where: { userId: user.id, provider: "credentials" },
        })

        if (!account?.access_token) return null

        const isValid = await bcrypt.compare(
          credentials.password as string,
          account.access_token
        )

        if (!isValid) return null

        logger.info("[auth][authorize] credentials accepted", {
          userId: user.id,
          email: user.email,
          role: user.role,
        })
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          companyId: user.companyId,
        }
      } catch (err) {
        logger.error("[auth][authorize] credentials lookup failed", {
          error: err,
          email: credentials?.email,
        })
        return null
      }
    },
  }),
  ...(googleClientId && googleClientSecret
    ? [
        Google({
          clientId: googleClientId,
          clientSecret: googleClientSecret,
        }),
      ]
    : []),
]

const trustHost =
  process.env.NODE_ENV === "development" ||
  !!process.env.RENDER_EXTERNAL_URL ||
  !!process.env.RENDER_EXTERNAL_HOSTNAME ||
  !!process.env.VERCEL_URL ||
  !!process.env.NEXT_PUBLIC_APP_URL

const { handlers, auth: baseAuth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  secret: authSecret,
  trustHost,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/auth/login",
    error: "/auth/error",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      try {
        if (account?.provider === "google" && user.email) {
          const dbUser = await db.user.findUnique({
            where: { email: user.email },
            select: { isActive: true },
          })
          if (!dbUser?.isActive) return false
        }
        return true
      } catch (err) {
        logger.error("[auth][signIn] sign in callback failed", {
          error: err,
          provider: account?.provider,
          email: user?.email,
        })
        return false
      }
    },
    async jwt({ token, user }) {
      if (user) {
        try {
          const dbUser = await db.user.findUnique({ where: { email: user.email! } })
          if (dbUser) {
            token.id = dbUser.id
            token.role = dbUser.role
            token.companyId = dbUser.companyId
          }
        } catch (err) {
          logger.error("[auth][jwt] user lookup failed", {
            error: err,
            email: user?.email,
          })
        }
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        try {
          session.user.id = (token.id as string) ?? null
          session.user.role = (token.role as string) ?? null
          session.user.companyId = (token.companyId as string | null | undefined) ?? null
        } catch (err) {
          logger.error("[auth][session] session enrichment failed", { error: err })
        }
      }
      logger.info("[auth][session] session resolved", {
        hasId: !!session.user.id,
        hasRole: !!session.user.role,
        userId: session.user.id,
      })
      return session
    },
  },
})

function isHangingPromise(err: unknown): boolean {
  if (typeof err === "object" && err !== null) {
    if (("digest" in err && (err as { digest?: string }).digest === "HANGING_PROMISE_REJECTION")) return true
    if (err instanceof Error && err.message.includes("prerendering")) return true
  }
  return false
}

export async function safeAuth() {
  try {
    return await baseAuth()
  } catch (err) {
    if (isHangingPromise(err)) return null
    throw err
  }
}

export { handlers, baseAuth as auth, signIn, signOut }

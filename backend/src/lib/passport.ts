import { backendUrl as backendBase } from "./urls"
import passport from "passport"
import { Strategy as GoogleStrategy, type VerifyCallback } from "passport-google-oauth20"
import { db } from "./db"
import { logger } from "./logger"

const googleClientId = process.env.GOOGLE_CLIENT_ID
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET
// URL publique du BACKEND — Google redirige vers /api/auth/google/callback
// qui vit sur l'API, pas sur le frontend. APP_URL/FRONTEND_URL = frontend.
const backendUrl = backendBase()

const callbackURL = `${backendUrl}/api/auth/google/callback`.replace(/([^:])\/\//g, "$1/")

if (googleClientId && googleClientSecret) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: googleClientId,
        clientSecret: googleClientSecret,
        callbackURL,
        scope: ["profile", "email"],
        // Protège le flux contre le CSRF de connexion : Google renvoie un `state` lié à la session.
        state: true,
      },
      async (_accessToken, _refreshToken, profile, done: VerifyCallback) => {
        try {
          const email = profile.emails?.[0]?.value
          // Google indique si l'adresse est vérifiée ; on refuse une adresse explicitement non vérifiée.
          const emailIsVerified = (profile.emails?.[0] as { verified?: boolean } | undefined)?.verified
          if (emailIsVerified === false) {
            return done(new Error("L'adresse email Google n'est pas vérifiée."))
          }
          const name = profile.displayName ?? `${profile.name?.givenName ?? ""} ${profile.name?.familyName ?? ""}`.trim()
          const firstName = profile.name?.givenName ?? null
          const lastName = profile.name?.familyName ?? null
          const avatarUrl = profile.photos?.[0]?.value ?? null
          const providerAccountId = profile.id

          if (!email) {
            return done(new Error("Google n'a pas fourni d'email."))
          }

          let user = await db.user.findUnique({
            where: { email },
            include: { accounts: { where: { provider: "google" } } },
          })

          if (!user) {
            user = await db.user.create({
              data: {
                email,
                name,
                firstName,
                lastName,
                avatarUrl,
                emailVerified: new Date(),
                accounts: {
                  create: {
                    type: "oauth",
                    provider: "google",
                    providerAccountId,
                  },
                },
              },
              include: { accounts: { where: { provider: "google" } } },
            })
            logger.info("[auth][google] user created", { userId: user.id })
          } else if (user.accounts.length === 0) {
            // Pré-détournement : sans vérification d'email à l'inscription, quelqu'un a pu créer ce compte
            // avec l'email d'autrui et un mot de passe de son choix. Tant que l'email n'est pas vérifié,
            // le mot de passe existant n'est pas digne de confiance : Google prouve ici la propriété de
            // l'adresse, on supprime donc les identifiants par mot de passe (récupérables via « mot de passe oublié »).
            if (!user.emailVerified) {
              await db.account.deleteMany({ where: { userId: user.id, provider: "credentials" } })
              await db.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })
              logger.warn("[auth][google] unverified credentials account neutralized on link", { userId: user.id })
            }
            await db.account.create({
              data: {
                userId: user.id,
                type: "oauth",
                provider: "google",
                providerAccountId,
              },
            })
            logger.info("[auth][google] linked to existing user", { userId: user.id })
          }

          if (!user.isActive) {
            return done(new Error("Ce compte est désactivé."))
          }

          return done(null, { userId: user.id, email: user.email, role: user.role })
        } catch (err) {
          logger.error("[auth][google] verify failed", { error: err instanceof Error ? err.message : String(err) })
          return done(err as Error)
        }
      }
    )
  )
} else {
  logger.warn("[auth][google] GOOGLE_CLIENT_ID ou GOOGLE_CLIENT_SECRET non définis. OAuth Google désactivé.")
}

passport.serializeUser((user, done) => {
  done(null, user)
})

passport.deserializeUser((user, done) => {
  done(null, user as Express.User)
})

export { passport }

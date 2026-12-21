import jwt from "jsonwebtoken"
import { createHash, createHmac } from "node:crypto"

function getSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) {
    throw new Error("[jwt] JWT_SECRET (ou AUTH_SECRET / NEXTAUTH_SECRET) est requis")
  }
  return secret
}

const secret = getSecret()

// Les tokens à usage spécifique (reset de mot de passe, vérification d'email) sont signés
// avec un secret dérivé distinct : ils ne peuvent jamais être acceptés comme token de session.
function deriveSecret(purpose: string): string {
  return createHmac("sha256", secret).update(`learning-os:${purpose}`).digest("hex")
}

const resetSecret = deriveSecret("password-reset")
const emailVerifySecret = deriveSecret("email-verify")

export type TokenPayload = {
  userId: string
  email: string
  role: string
}

export type ResetTokenPayload = {
  userId: string
  email: string
  /** Empreinte du hash de mot de passe courant : le token devient invalide dès que le mot de passe change. */
  fp: string
  type: "password-reset"
}

export type EmailVerifyTokenPayload = {
  userId: string
  email: string
  type: "email-verify"
}

/** Empreinte courte et non réversible d'un hash de mot de passe (lie un token de reset à un seul usage). */
export function passwordFingerprint(passwordHash: string | null | undefined): string {
  return createHash("sha256").update(passwordHash ?? "").digest("hex").slice(0, 24)
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, secret, { expiresIn: "7d" })
}

export function verifyToken(token: string): TokenPayload {
  const decoded = jwt.verify(token, secret) as TokenPayload & { type?: string }
  // Défense en profondeur : un token typé n'est jamais un token de session.
  if (decoded.type) throw new jwt.JsonWebTokenError("invalid token type")
  return decoded
}

export function signResetToken(payload: { userId: string; email: string; fp: string }): string {
  return jwt.sign({ ...payload, type: "password-reset" }, resetSecret, { expiresIn: "1h" })
}

export function verifyResetToken(token: string): ResetTokenPayload {
  const decoded = jwt.verify(token, resetSecret) as ResetTokenPayload
  if (decoded.type !== "password-reset") throw new jwt.JsonWebTokenError("invalid token type")
  return decoded
}

export function signEmailVerifyToken(payload: { userId: string; email: string }): string {
  return jwt.sign({ ...payload, type: "email-verify" }, emailVerifySecret, { expiresIn: "48h" })
}

export function verifyEmailVerifyToken(token: string): EmailVerifyTokenPayload {
  const decoded = jwt.verify(token, emailVerifySecret) as EmailVerifyTokenPayload
  if (decoded.type !== "email-verify") throw new jwt.JsonWebTokenError("invalid token type")
  return decoded
}

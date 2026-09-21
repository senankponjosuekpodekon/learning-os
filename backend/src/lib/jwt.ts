import jwt from "jsonwebtoken"

function getSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) {
    throw new Error("[jwt] JWT_SECRET (ou AUTH_SECRET / NEXTAUTH_SECRET) est requis")
  }
  return secret
}

const secret = getSecret()

export type TokenPayload = {
  userId: string
  email: string
  role: string
}

export type ResetTokenPayload = {
  userId: string
  email: string
  type: "password-reset"
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, secret, { expiresIn: "7d" })
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, secret) as TokenPayload
}

export function signResetToken(payload: { userId: string; email: string }): string {
  return jwt.sign({ ...payload, type: "password-reset" }, secret, { expiresIn: "1h" })
}

export function verifyResetToken(token: string): ResetTokenPayload {
  return jwt.verify(token, secret) as ResetTokenPayload
}

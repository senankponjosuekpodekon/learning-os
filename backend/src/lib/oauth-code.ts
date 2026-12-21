import { randomBytes } from "node:crypto"
import { redis } from "./redis"

// Code à usage unique échangeable contre le JWT après le callback OAuth.
// Évite de faire transiter le JWT dans l'URL (historique, logs, en-tête Referer).
const TTL_SECONDS = 60
const memory = new Map<string, { token: string; expiresAt: number }>()

setInterval(() => {
  const now = Date.now()
  for (const [code, entry] of memory) if (entry.expiresAt < now) memory.delete(code)
}, 60_000).unref()

export async function createOAuthCode(token: string): Promise<string> {
  const code = randomBytes(32).toString("base64url")
  if (redis) {
    await redis.set(`oauth_code:${code}`, token, "EX", TTL_SECONDS)
  } else {
    memory.set(code, { token, expiresAt: Date.now() + TTL_SECONDS * 1000 })
  }
  return code
}

/** Consomme le code : un second appel avec le même code renvoie null. */
export async function consumeOAuthCode(code: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(code)) return null
  if (redis) {
    const key = `oauth_code:${code}`
    const token = await redis.get(key)
    if (!token) return null
    const removed = await redis.del(key)
    return removed === 1 ? token : null
  }
  const entry = memory.get(code)
  memory.delete(code)
  if (!entry || entry.expiresAt < Date.now()) return null
  return entry.token
}

import { redis } from "./redis"

type Bucket = {
  count: number
  expiresAt: number
}

const globalStore = globalThis as typeof globalThis & {
  __rateLimitStore?: Map<string, Bucket>
}

const memoryStore = (globalStore.__rateLimitStore ??= new Map<string, Bucket>())

function cleanupExpiredBuckets() {
  const now = Date.now()
  for (const [key, bucket] of memoryStore) {
    if (bucket.expiresAt < now) memoryStore.delete(key)
  }
}

// Nettoyage toutes les 5 minutes pour éviter une fuite lente en mémoire
setInterval(cleanupExpiredBuckets, 5 * 60 * 1000)

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfter: number }

// Script Lua atomique : incrémmente la clé et fixe l'expiration au premier appel
const RATE_LIMIT_LUA = `
  local key = KEYS[1]
  local limit = tonumber(ARGV[1])
  local window = tonumber(ARGV[2])
  local current = redis.call("GET", key)
  if not current then
    redis.call("SET", key, 1, "PX", window)
    return {1, window}
  end
  local next = redis.call("INCR", key)
  local ttl = redis.call("PTTL", key)
  if ttl == -1 then
    redis.call("PEXPIRE", key, window)
    ttl = window
  end
  return {next, ttl}
`

async function hitRedisRateLimit({
  identifier,
  limit,
  windowMs,
}: {
  identifier: string
  limit: number
  windowMs: number
}): Promise<RateLimitResult> {
  if (!redis) return hitMemoryRateLimit({ identifier, limit, windowMs })

  const key = `rate_limit:${identifier}`
  const result = (await redis.eval(RATE_LIMIT_LUA, 1, key, String(limit), String(windowMs))) as [number, number]
  const count = result[0]
  const ttl = result[1]

  if (count > limit) {
    const retryAfter = Math.max(1, Math.ceil(ttl > 0 ? ttl / 1000 : windowMs / 1000))
    return { ok: false, retryAfter }
  }

  return { ok: true, remaining: Math.max(0, limit - count) }
}

function hitMemoryRateLimit({
  identifier,
  limit,
  windowMs,
}: {
  identifier: string
  limit: number
  windowMs: number
}): RateLimitResult {
  const now = Date.now()
  const bucket = memoryStore.get(identifier)

  if (!bucket || bucket.expiresAt < now) {
    memoryStore.set(identifier, { count: 1, expiresAt: now + windowMs })
    return { ok: true, remaining: limit - 1 }
  }

  if (bucket.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.expiresAt - now) / 1000))
    return { ok: false, retryAfter }
  }

  bucket.count += 1
  memoryStore.set(identifier, bucket)
  return { ok: true, remaining: Math.max(0, limit - bucket.count) }
}

/**
 * Rate limiting Redis si REDIS_URL est défini, sinon en mémoire.
 */
export async function hitRateLimit({
  identifier,
  limit,
  windowMs,
}: {
  identifier: string
  limit: number
  windowMs: number
}): Promise<RateLimitResult> {
  return hitRedisRateLimit({ identifier, limit, windowMs })
}

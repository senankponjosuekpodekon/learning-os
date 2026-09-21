import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

type Bucket = {
  count: number
  expiresAt: number
}

const globalStore = globalThis as typeof globalThis & {
  __rateLimitStore?: Map<string, Bucket>
  __upstashRatelimits?: Map<string, Ratelimit>
}

const memoryStore = (globalStore.__rateLimitStore ??= new Map<string, Bucket>())
const upstashInstances = (globalStore.__upstashRatelimits ??= new Map<string, Ratelimit>())

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfter: number }

function getUpstashRatelimit(limit: number, windowSeconds: number): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN

  if (!url || !token) return null

  const key = `${limit}:${windowSeconds}`
  const cached = upstashInstances.get(key)
  if (cached) return cached

  const redis = new Redis({ url, token })
  const ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, `${windowSeconds} s`),
    analytics: true,
    prefix: "ratelimit",
  })

  upstashInstances.set(key, ratelimit)
  return ratelimit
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
 * Rate limiting with Upstash Redis on serverless (Vercel), falls back to in-memory
 * for local development / CI. Returns the number of requests remaining or a
 * retry-after value in seconds.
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
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000))
  const upstash = getUpstashRatelimit(limit, windowSeconds)

  if (upstash) {
    const result = await upstash.limit(identifier)
    if (!result.success) {
      const retryAfter = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000))
      return { ok: false, retryAfter }
    }
    return { ok: true, remaining: result.remaining }
  }

  return hitMemoryRateLimit({ identifier, limit, windowMs })
}

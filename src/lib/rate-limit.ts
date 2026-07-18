type Bucket = {
  count: number
  expiresAt: number
}

const globalStore = globalThis as typeof globalThis & {
  __rateLimitStore?: Map<string, Bucket>
}

const store = (globalStore.__rateLimitStore ??= new Map<string, Bucket>())

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfter: number }

export function hitRateLimit({
  identifier,
  limit,
  windowMs,
}: {
  identifier: string
  limit: number
  windowMs: number
}): RateLimitResult {
  const now = Date.now()
  const bucket = store.get(identifier)

  if (!bucket || bucket.expiresAt < now) {
    store.set(identifier, { count: 1, expiresAt: now + windowMs })
    return { ok: true, remaining: limit - 1 }
  }

  if (bucket.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((bucket.expiresAt - now) / 1000))
    return { ok: false, retryAfter }
  }

  bucket.count += 1
  store.set(identifier, bucket)
  return { ok: true, remaining: Math.max(0, limit - bucket.count) }
}

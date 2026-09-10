import { NextRequest } from "next/server"
import { handlers } from "@/lib/auth"
import { hitRateLimit } from "@/lib/rate-limit"

const { GET, POST: nextAuthPost } = handlers

export { GET }

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  const limiter = await hitRateLimit({ identifier: `auth:${ip}`, limit: 10, windowMs: 60_000 })
  if (!limiter.ok) {
    return new Response(
      JSON.stringify({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` }),
      {
        status: 429,
        headers: { "Content-Type": "application/json" },
      }
    )
  }

  return nextAuthPost(req)
}

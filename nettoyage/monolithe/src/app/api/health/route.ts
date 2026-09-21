import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { connection } from "next/server"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"
import { Redis } from "@upstash/redis"

async function checkRedis(): Promise<{ ok: boolean; latencyMs: number }> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN

  if (!url || !token) {
    return { ok: true, latencyMs: 0 } // not configured, considered healthy
  }

  const start = Date.now()
  try {
    const redis = new Redis({ url, token })
    await redis.ping()
    return { ok: true, latencyMs: Date.now() - start }
  } catch (err) {
    logger.error("Redis health check failed", { error: err })
    return { ok: false, latencyMs: Date.now() - start }
  }
}

async function _GET() {
  await connection()
  const start = Date.now()
  const checks: Record<string, { ok: boolean; latencyMs: number; message?: string }> = {}

  // Database check
  const dbStart = Date.now()
  try {
    await db.$queryRaw`SELECT 1`
    checks.database = { ok: true, latencyMs: Date.now() - dbStart }
  } catch (err) {
    logger.error("Database health check failed", { error: err })
    checks.database = { ok: false, latencyMs: Date.now() - dbStart, message: "Connection failed" }
  }

  // Redis check
  checks.redis = await checkRedis()

  const healthy = Object.values(checks).every((c) => c.ok)
  const totalLatencyMs = Date.now() - start

  logger.info("Health check", { healthy, checks, totalLatencyMs })

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "unhealthy",
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version ?? "0.1.0",
      checks,
      totalLatencyMs,
    },
    { status: healthy ? 200 : 503 }
  )
}

export const GET = apiRoute(_GET)

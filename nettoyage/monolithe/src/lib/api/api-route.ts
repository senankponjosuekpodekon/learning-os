/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server"
import { logger } from "@/lib/logger"
import { isAppError, mapPrismaError } from "@/lib/errors"

type AnyRouteHandler = (...args: any[]) => Promise<Response> | Response

export function apiRoute<T extends AnyRouteHandler>(handler: T): T {
  return (async (...args: Parameters<T>): Promise<Response> => {
    try {
      const result = handler(...args)
      return await result
    } catch (error) {
      if (isAppError(error)) {
        logger.warn(`[API ${error.status}] ${error.message}`, {
          error,
          status: error.status,
          code: error.code,
        })
        return NextResponse.json(
          { error: error.message, code: error.code },
          { status: error.status }
        )
      }

      const mapped = mapPrismaError(error)
      if (mapped) {
        logger.warn(`[API Prisma ${mapped.status}] ${mapped.message}`, {
          error,
          code: mapped.code,
        })
        return NextResponse.json(
          { error: mapped.message, code: mapped.code },
          { status: mapped.status }
        )
      }

      logger.error("[API 500] Unhandled error", { error })
      return NextResponse.json(
        { error: "Erreur serveur." },
        { status: 500 }
      )
    }
  }) as T
}

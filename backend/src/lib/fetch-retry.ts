import { logger } from "./logger"

type FetchRetryOptions = {
  retries?: number
  retryDelayMs?: number
  shouldRetry?: (res: Response, attempt: number) => boolean
}

export async function fetchWithRetry(
  input: string | URL,
  init?: RequestInit,
  options: FetchRetryOptions = {}
): Promise<Response> {
  const { retries = 3, retryDelayMs = 500, shouldRetry } = options
  let lastError: Error | undefined

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const res = await fetch(input, init)
      if (res.ok) return res
      if (shouldRetry && !shouldRetry(res, attempt)) {
        return res
      }
      if (res.status >= 400 && res.status < 500) {
        return res
      }
      if (attempt === retries - 1) return res
      logger.warn("[fetch-retry] attempt failed", { url: String(input), status: res.status, attempt: attempt + 1 })
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      logger.warn("[fetch-retry] attempt threw", { url: String(input), attempt: attempt + 1, error: lastError.message })
      if (attempt === retries - 1) throw lastError
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)))
  }

  throw lastError ?? new Error(`[fetch-retry] all retries exhausted: ${String(input)}`)
}

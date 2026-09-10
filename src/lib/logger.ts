type LogLevel = "debug" | "info" | "warn" | "error"

interface LogContext extends Record<string, unknown> {
  error?: Error | unknown
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack }
  }
  return { message: String(err) }
}

function buildLogEntry(
  level: LogLevel,
  message: string,
  context: LogContext = {}
): Record<string, unknown> {
  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level: level.toUpperCase(),
    message,
    service: "learning-os",
    env: process.env.NODE_ENV ?? "development",
  }

  for (const [key, value] of Object.entries(context)) {
    if (key === "error" && value !== undefined) {
      entry[key] = serializeError(value)
    } else if (isPlainObject(value)) {
      entry[key] = value
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      entry[key] = value
    } else if (value !== undefined && value !== null) {
      entry[key] = String(value)
    }
  }

  return entry
}

function output(level: LogLevel, message: string, context: LogContext = {}) {
  const entry = buildLogEntry(level, message, context)

  if (process.env.NODE_ENV === "production") {
    // Emit JSON in production for log aggregation
    console.log(JSON.stringify(entry))
    return
  }

  // Pretty print in development
  const color = {
    debug: "\x1b[34m",
    info: "\x1b[32m",
    warn: "\x1b[33m",
    error: "\x1b[31m",
  }[level]

  const reset = "\x1b[0m"
  const prefix = `${color}[${level.toUpperCase()}]${reset}`

  if (context.error) {
    const err = context.error instanceof Error ? context.error : new Error(String(context.error))
    console.error(prefix, message, err, context)
    return
  }

  console.log(prefix, message, context)
}

export const logger = {
  debug: (message: string, context?: LogContext) => output("debug", message, context),
  info: (message: string, context?: LogContext) => output("info", message, context),
  warn: (message: string, context?: LogContext) => output("warn", message, context),
  error: (message: string, context?: LogContext) => output("error", message, context),
}

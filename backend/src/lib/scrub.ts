const SENSITIVE_KEY = /pass(word)?|token|secret|authorization|cookie|api[-_]?key|code/i
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g

/** Masque emails et valeurs sensibles avant envoi aux logs / à Sentry. Profondeur bornée. */
export function scrub<T>(value: T, depth = 0): T {
  if (depth > 5) return "[depth]" as unknown as T
  if (typeof value === "string") return value.replace(EMAIL, "[email]") as unknown as T
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1)) as unknown as T
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY.test(k) ? "[redacted]" : scrub(v, depth + 1)
    }
    return out as T
  }
  return value
}

/** Chemin interne sûr pour une redirection post-connexion ; retourne `fallback` sinon. */
export function safeRedirectPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string") return fallback
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback
  if (/[\u0000-\u001f]/.test(value)) return fallback
  return value
}

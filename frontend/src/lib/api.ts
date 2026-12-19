export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

/**
 * Mode proxy (NEXT_PUBLIC_API_PROXY=true) : le navigateur appelle l'API via /backend (rewrite Next.js),
 * donc sous le domaine du frontend. Le JWT vit alors dans un cookie httpOnly posé par l'API :
 * le JavaScript ne le lit plus jamais (protection contre le vol de session par XSS).
 */
export const API_PROXY = process.env.NEXT_PUBLIC_API_PROXY === "true"

/** URL réelle de l'API (redirections navigateur, ex. OAuth Google). */
export function apiDirectUrl(path: string): string {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export function apiUrl(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`
  if (API_PROXY && typeof window !== "undefined") return `/backend${p}`
  return `${API_URL}${p}`
}

function getClientToken(): string | null {
  if (typeof document === "undefined" || API_PROXY) return null
  const match = document.cookie.match(/(?:^|;\s*)auth-token=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : null
}

export async function apiFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  // Le cookie auth-token vit sur le domaine frontend — il n'est JAMAIS envoyé
  // à l'API (cross-domain). On le passe en Bearer pour l'auth client-side.
  const token = getClientToken()
  // FormData : ne PAS fixer Content-Type — le browser ajoute le boundary multipart.
  const isFormData = typeof FormData !== "undefined" && init?.body instanceof FormData
  const method = (init?.method ?? "GET").toUpperCase()
  // Retry seulement sur les requêtes idempotentes (GET/HEAD) — jamais sur les
  // mutations (POST/PUT/DELETE) pour éviter les double-soumissions.
  const idempotent = method === "GET" || method === "HEAD"

  const doFetch = () =>
    fetch(apiUrl(path), {
      credentials: "include",
      ...init,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
    })

  // Erreur réseau (backend down / cold-start Render) → retry GET puis 503 au
  // lieu de throw. Évite le crash des Server Components (#441) qui utilisent
  // apiFetch (pages publiques : /domains, /track, /offers…).
  const attempts = idempotent ? 3 : 1
  for (let i = 0; i < attempts; i++) {
    try {
      return await doFetch()
    } catch {
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1500 * (i + 1)))
    }
  }
  return new Response(JSON.stringify({ error: "backend_unavailable" }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  })
}

export async function apiFetchServer(
  path: string,
  token: string,
  init?: RequestInit
): Promise<Response> {
  const doFetch = () =>
    fetch(apiUrl(path), {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      cache: "no-store",
      ...init,
    })

  // Le backend (Render free) peut être en cold-start : on retente sur erreur
  // réseau, puis on renvoie un 503 au lieu de throw — évite le crash de la
  // Server Component (page "Une erreur est survenue").
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await doFetch()
    } catch {
      if (attempt < 2) await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)))
    }
  }
  return new Response(JSON.stringify({ error: "backend_unavailable" }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  })
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export function apiUrl(path: string): string {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`
}

function getClientToken(): string | null {
  if (typeof document === "undefined") return null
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
  return fetch(apiUrl(path), {
    credentials: "include",
    ...init,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  })
}

export async function apiFetchServer(
  path: string,
  token: string,
  init?: RequestInit
): Promise<Response> {
  return fetch(apiUrl(path), {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
    ...init,
  })
}

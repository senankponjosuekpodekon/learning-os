export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export function apiUrl(path: string): string {
  return `${API_URL}${path.startsWith("/") ? path : `/${path}`}`
}

export async function apiFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  return fetch(apiUrl(path), {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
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

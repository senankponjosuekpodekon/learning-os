"use client"

import { useEffect } from "react"
import { apiFetch, API_PROXY } from "@/lib/api"
import { useAppStore } from "@/lib/store"

// Une seule requête /me par session, même si plusieurs composants montent.
let hydratePromise: Promise<void> | null = null

function hasAuthCookie(): boolean {
  // Cookie httpOnly en mode proxy : invisible au JS, on tente /me (401 silencieux si déconnecté).
  if (API_PROXY) return true
  return typeof document !== "undefined" && /(?:^|;\s*)auth-token=/.test(document.cookie)
}

type MeUser = { id: string; email: string; name?: string | null; role?: string }

async function hydrate(setUser: (u: MeUser | null) => void) {
  try {
    const res = await apiFetch("/api/auth/me")
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { user?: MeUser } | null
      if (data?.user) setUser(data.user)
    }
  } catch {
    // Silencieux — la navbar reste en mode déconnecté.
  }
}

/**
 * Hydrate le store user sur les pages publiques : le cookie auth-token
 * existe mais le store Zustand (mémoire) est vide après un chargement frais.
 * Sans ça, la navbar affiche "login" alors que l'user est connecté.
 */
export default function UserHydrator() {
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)

  useEffect(() => {
    if (user || !hasAuthCookie()) return
    if (!hydratePromise) {
      hydratePromise = hydrate(setUser).finally(() => {
        hydratePromise = null
      })
    }
  }, [user, setUser])

  return null
}

import { apiFetch } from "./api"
import { useRouter } from "next/navigation"
import { useAppStore } from "./store"

export function useUser() {
  const user = useAppStore((s) => s.user)
  const clearUser = useAppStore((s) => s.clearUser)
  const router = useRouter()

  function logout(redirectTo = "/") {
    // Cookie httpOnly : seul le serveur peut l'effacer.
    void apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {})
    if (typeof document !== "undefined") {
      document.cookie = "auth-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax"
    }
    clearUser()
    router.push(redirectTo)
  }

  return { user, isLoggedIn: !!user, logout }
}

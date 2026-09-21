"use client"

import { useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { apiFetch } from "@/lib/api"
import { useAppStore } from "@/lib/store"
import { Suspense } from "react"

/**
 * Callback OAuth (Google) — le backend redirige ici avec ?token=…&redirectTo=…
 * Pose le cookie auth-token sur le domaine frontend (requis pour les server
 * components), charge le user dans le store, puis redirige vers la cible.
 */
function CallbackInner() {
  const router = useRouter()
  const params = useSearchParams()
  const setUser = useAppStore((s) => s.setUser)
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true

    const token = params.get("token")
    const redirectTo = params.get("redirectTo") ?? "/dashboard"
    const safeRedirect = redirectTo.startsWith("/") ? redirectTo : "/dashboard"

    if (!token) {
      router.replace("/auth/error?error=missing_token")
      return
    }

    // Cookie frontend (lisible par les server components via cookies()).
    const isHttps = window.location.protocol === "https:"
    document.cookie = `auth-token=${token}; path=/; SameSite=Lax${isHttps ? "; Secure" : ""}; max-age=${7 * 24 * 60 * 60}`

    // Charge le profil pour hydrater le store avant la redirection.
    apiFetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user)
      })
      .catch(() => {})
      .finally(() => router.replace(safeRedirect))
  }, [params, router, setUser])

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
      <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Connexion en cours…</div>
    </div>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Connexion en cours…</div>
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  )
}

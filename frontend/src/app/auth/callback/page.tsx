"use client"

import { useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { apiFetch, API_PROXY } from "@/lib/api"
import { useAppStore } from "@/lib/store"
import { Suspense } from "react"

/**
 * Callback OAuth (Google) — le backend redirige ici avec ?code=…&redirectTo=…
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

    const code = params.get("code")
    const redirectTo = params.get("redirectTo") ?? "/dashboard"
    // Chemin interne uniquement : "//domaine.com" ou "/\\domaine.com" seraient interprétés comme des URL externes.
    const safeRedirect =
      redirectTo.startsWith("/") && !redirectTo.startsWith("//") && !redirectTo.includes("\\") ? redirectTo : "/dashboard"

    if (!code) {
      router.replace("/auth/error?error=missing_token")
      return
    }

    // Le callback ne transporte plus le JWT dans l'URL : on échange un code à usage unique (60 s).
    apiFetch("/api/auth/oauth/exchange", { method: "POST", body: JSON.stringify({ code }) })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (exchange: { token?: string } | null) => {
        const token = exchange?.token
        if (!token) {
          router.replace("/auth/error?error=missing_token")
          return
        }

        // Cookie frontend (lisible par les server components via cookies()).
        const isHttps = window.location.protocol === "https:"
        if (!API_PROXY) document.cookie = `auth-token=${token}; path=/; SameSite=Lax${isHttps ? "; Secure" : ""}; max-age=${7 * 24 * 60 * 60}`

        // Charge le profil pour hydrater le store avant la redirection.
        try {
          const res = await apiFetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } })
          const data = res.ok ? await res.json() : null
          if (data?.user) setUser(data.user)
        } catch {
          // l'hydratation du store est facultative
        }
        router.replace(safeRedirect)
      })
      .catch(() => router.replace("/auth/error?error=missing_token"))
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

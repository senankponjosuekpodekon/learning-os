"use client"

import { useState } from "react"
import { apiFetch } from "@/lib/api"
import { Loader2 } from "lucide-react"

interface CheckoutButtonProps {
  plan: "MONTHLY" | "ANNUAL"
  trackId?: string | null
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
}

export function CheckoutButton({ plan, trackId, children, className, style }: CheckoutButtonProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleCheckout() {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch("/api/stripe/checkout", {
        method: "POST",
        body: JSON.stringify({ plan, trackId }),
      })
      if (res.status === 401) {
        // Non connecté → inscription d'abord, le checkout requiert un compte.
        window.location.href = "/auth/register"
        return
      }
      const data = (await res.json()) as { url?: string; error?: string }
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Impossible de démarrer le paiement.")
      }
      window.location.href = data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleCheckout}
        disabled={loading}
        className={className}
        style={style}
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Redirection...
          </>
        ) : (
          children
        )}
      </button>
      {error && (
        <p className="text-xs mt-2" style={{ color: "var(--error)" }}>{error}</p>
      )}
    </>
  )
}

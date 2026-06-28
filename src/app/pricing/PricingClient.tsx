"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Sparkles } from "lucide-react"

type Track = { id: string; name: string; domain: { name: string } }

export default function PricingClient({
  plan, price, period, label, description, badge, tracks,
}: {
  plan: "MONTHLY" | "ANNUAL"
  price: string
  period: string
  label: string
  description: string
  badge?: string
  tracks: Track[]
}) {
  const router = useRouter()
  const [selectedTrack, setSelectedTrack] = useState(tracks[0]?.id ?? "")
  const [loading, setLoading] = useState(false)

  const handleCheckout = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, trackId: selectedTrack }),
      })
      const data = await res.json()

      if (!res.ok) {
        if (res.status === 401) { router.push("/auth/login"); return }
        alert(data.error ?? "Erreur lors du paiement.")
        return
      }

      if (data.url) window.location.href = data.url
    } finally {
      setLoading(false)
    }
  }

  const isPopular = plan === "ANNUAL"

  return (
    <div
      className="relative border rounded-2xl p-7 flex flex-col"
      style={{
        background: "var(--surface)",
        borderColor: isPopular ? "var(--primary)" : "var(--border)",
        boxShadow: isPopular ? "0 0 0 1px var(--primary)" : undefined,
      }}
    >
      {badge && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-bold px-3 py-1 rounded-full text-white"
          style={{ background: "var(--primary)" }}>
          {badge}
        </div>
      )}

      <div className="mb-6">
        <div className="text-sm font-medium mb-1" style={{ color: "var(--foreground-muted)" }}>{label}</div>
        <div className="flex items-end gap-1.5">
          <span className="text-4xl font-bold">{price} €</span>
          <span className="text-sm mb-1.5" style={{ color: "var(--foreground-muted)" }}>{period}</span>
        </div>
        <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>{description}</p>
      </div>

      {/* Sélection parcours */}
      {tracks.length > 0 && (
        <div className="mb-5">
          <label className="block text-xs font-medium mb-2" style={{ color: "var(--foreground-muted)" }}>
            Parcours de départ
          </label>
          <select
            value={selectedTrack}
            onChange={(e) => setSelectedTrack(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
          >
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>{t.domain.name} › {t.name}</option>
            ))}
          </select>
        </div>
      )}

      <button
        onClick={handleCheckout}
        disabled={loading}
        className="mt-auto w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-60"
        style={{
          background: isPopular ? "var(--primary)" : "var(--surface-2)",
          color: isPopular ? "white" : "var(--foreground)",
          border: isPopular ? "none" : "1px solid var(--border)",
        }}
      >
        {loading ? (
          <><Loader2 className="w-4 h-4 animate-spin" />Redirection...</>
        ) : (
          <><Sparkles className="w-4 h-4" />Commencer maintenant</>
        )}
      </button>

      <p className="text-xs text-center mt-3" style={{ color: "var(--foreground-muted)" }}>
        Paiement sécurisé · Résiliable à tout moment
      </p>
    </div>
  )
}

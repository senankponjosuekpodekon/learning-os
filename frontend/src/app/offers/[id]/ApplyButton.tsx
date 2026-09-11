"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export function ApplyButton({ offerId, hasApplied, isLoggedIn }: { offerId: string; hasApplied: boolean; isLoggedIn: boolean }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState(hasApplied)
  const [notes, setNotes] = useState("")

  const handleApply = async () => {
    if (!isLoggedIn) {
      router.push("/auth/login")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${apiUrl}/api/offers/${offerId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ notes }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Erreur lors de la candidature.")
      } else {
        setApplied(true)
      }
    } catch {
      setError("Erreur réseau.")
    } finally {
      setLoading(false)
    }
  }

  if (applied) {
    return (
      <div className="p-4 rounded-xl text-sm font-medium text-center" style={{ background: "rgba(16,185,129,0.08)", color: "var(--success)" }}>
        ✅ Candidature envoyée
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Message optionnel pour l'entreprise..."
        rows={3}
        className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
        style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
      />
      {error && <div className="text-sm" style={{ color: "var(--error)" }}>{error}</div>}
      <button
        onClick={handleApply}
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
        style={{ background: "var(--primary)" }}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {isLoggedIn ? "Postuler" : "Se connecter et postuler"}
      </button>
    </div>
  )
}

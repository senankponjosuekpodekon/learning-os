"use client"

import { useState } from "react"
import Link from "next/link"
import { apiFetch } from "@/lib/api"
import { Loader2 } from "lucide-react"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("")
    setError("")
    setLoading(true)

    const res = await apiFetch("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    })

    setLoading(false)

    if (res.ok) {
      setStatus("Si ce compte existe, un email de réinitialisation vient d'être envoyé.")
      setEmail("")
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || "Une erreur est survenue. Réessaie plus tard.")
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
      <div className="w-full max-w-md rounded-2xl border p-8 shadow-lg" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <h1 className="text-2xl font-bold mb-2">Mot de passe oublié ?</h1>
        <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
          Entre ton email pour recevoir un lien de réinitialisation.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="thomas@email.com"
              required
              className="w-full rounded-xl px-4 py-3 text-sm outline-none"
              style={{
                background: "var(--background)",
                border: "1px solid var(--border)",
                color: "var(--foreground)",
              }}
            />
          </div>

          {status && (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(16,185,129,0.1)", color: "var(--success)", border: "1px solid rgba(16,185,129,0.2)" }}>
              {status}
            </div>
          )}

          {error && (
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--primary)" }}
          >
            {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Envoi...</> : "Envoyer le lien"}
          </button>
        </form>

        <p className="text-center text-sm mt-6" style={{ color: "var(--foreground-muted)" }}>
          <Link href="/auth/login" className="font-medium hover:opacity-80" style={{ color: "var(--primary)" }}>
            ← Retour à la connexion
          </Link>
        </p>
      </div>
    </div>
  )
}

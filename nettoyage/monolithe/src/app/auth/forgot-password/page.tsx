"use client"

import { useState } from "react"
import Link from "next/link"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [status, setStatus] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setStatus("Cette fonctionnalité arrive bientôt. Contacte le support si besoin.")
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
            <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
              {status}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90"
            style={{ background: "var(--primary)" }}
          >
            Envoyer le lien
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

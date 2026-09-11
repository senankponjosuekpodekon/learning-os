"use client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default function GenerateCertificateButton() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleGenerate = async () => {
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`${apiUrl}/api/certificate/generate`, {
        credentials: "include",
        redirect: "follow",
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? "Erreur lors de la génération.")
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      window.open(url, "_blank")
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={handleGenerate}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 text-white text-sm font-medium px-5 py-2.5 rounded-xl disabled:opacity-60"
        style={{ background: "var(--success)" }}
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {loading ? "Génération..." : "Générer mon certificat"}
      </button>
      {error && <div className="text-xs" style={{ color: "var(--error)" }}>{error}</div>}
    </div>
  )
}

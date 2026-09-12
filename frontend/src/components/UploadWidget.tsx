"use client"

import { useState } from "react"
import { Upload, CheckCircle, AlertCircle } from "lucide-react"
import { API_URL } from "@/lib/api"

const types = [
  { value: "cv", label: "CV" },
  { value: "coverLetter", label: "Lettre de motivation" },
  { value: "internshipAgreement", label: "Convention de stage" },
  { value: "identity", label: "Pièce d'identité" },
  { value: "other", label: "Autre" },
]

type UploadWidgetProps = {
  type?: string
  onUpload?: (url: string) => void
}

export default function UploadWidget({ type: initialType, onUpload }: UploadWidgetProps) {
  const [file, setFile] = useState<File | null>(null)
  const [type, setType] = useState(initialType ?? "cv")
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle")
  const [message, setMessage] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file) return
    setStatus("uploading")

    const form = new FormData()
    form.append("file", file)
    form.append("type", type)

    try {
      const res = await fetch(`${API_URL}/api/uploads`, {
        method: "POST",
        body: form,
        credentials: "include",
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setStatus("success")
        setMessage(data.url ?? "Upload réussi.")
        setFile(null)
        if (data.url && onUpload) onUpload(data.url)
      } else {
        setStatus("error")
        setMessage(data.error ?? "Échec de l'upload.")
      }
    } catch {
      setStatus("error")
      setMessage("Impossible de contacter le serveur.")
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
      <h3 className="font-semibold mb-4 flex items-center gap-2"><Upload className="w-4 h-4" /> Téléverser un document</h3>

      <div className="mb-4">
        <label className="block text-sm mb-1" style={{ color: "var(--foreground-muted)" }}>Type</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-full rounded-lg p-2 text-sm"
          style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--foreground)" }}
        >
          {types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      <div className="mb-4">
        <label className="block text-sm mb-1" style={{ color: "var(--foreground-muted)" }}>Fichier (PDF, image, doc — max 5 Mo)</label>
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="w-full text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={!file || status === "uploading"}
        className="text-sm text-white px-4 py-2 rounded-lg font-medium disabled:opacity-50"
        style={{ background: "var(--primary)" }}
      >
        {status === "uploading" ? "Envoi..." : "Téléverser"}
      </button>

      {status === "success" && (
        <div className="mt-4 text-sm flex items-center gap-2" style={{ color: "var(--success)" }}>
          <CheckCircle className="w-4 h-4" /> {message}
        </div>
      )}
      {status === "error" && (
        <div className="mt-4 text-sm flex items-center gap-2" style={{ color: "var(--error)" }}>
          <AlertCircle className="w-4 h-4" /> {message}
        </div>
      )}
    </form>
  )
}

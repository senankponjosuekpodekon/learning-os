"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { Save, RotateCcw, Loader2, FileText } from "lucide-react"

type Overrides = Record<string, { prompt: string; updatedAt: string }>

const KEY_LABELS: Record<string, string> = {
  document_review: "Review de document (CV, lettre)",
  "interview.questions": "Entretien blanc — questions",
  "interview.score": "Entretien blanc — scoring STAR",
  "career_studio.tasks": "Career Studio — tâches",
  "career_studio.skills": "Career Studio — compétences",
  "career_studio.statement": "Career Studio — statement",
  "career_studio.paths": "Career Studio — pistes",
}

export default function PromptsClient({ keys, overrides }: { keys: string[]; overrides: Overrides }) {
  const t = useTranslations("admin_prompts")
  const [drafts, setDrafts] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(overrides).map(([k, v]) => [k, v.prompt])),
  )
  const [busy, setBusy] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [error, setError] = useState("")

  async function save(key: string) {
    const prompt = drafts[key]?.trim()
    if (!prompt) return
    setBusy(key)
    setError("")
    try {
      const res = await apiFetch(`/api/admin/prompts/${encodeURIComponent(key)}`, {
        method: "PUT",
        body: JSON.stringify({ prompt }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error ?? t("error"))
        return
      }
      setSaved(key)
      setTimeout(() => setSaved(null), 2000)
    } finally {
      setBusy(null)
    }
  }

  async function reset(key: string) {
    setBusy(key)
    setError("")
    try {
      await apiFetch(`/api/admin/prompts/${encodeURIComponent(key)}`, { method: "DELETE" })
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm" style={{ color: "var(--error)" }}>{error}</p>}
      <p className="text-xs rounded-lg p-3" style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--foreground-muted)" }}>
        {t("hint")}
      </p>
      {keys.map((key) => {
        const hasOverride = key in overrides
        const isDirty = (drafts[key] ?? "") !== (overrides[key]?.prompt ?? "")
        return (
          <div key={key} className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4" style={{ color: "var(--primary)" }} />
              <h2 className="font-semibold text-sm">{KEY_LABELS[key] ?? key}</h2>
              <code className="text-xs px-1.5 py-0.5 rounded" style={{ background: "var(--background)", color: "var(--foreground-muted)" }}>
                {key}
              </code>
              {hasOverride && (
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.12)", color: "var(--primary)" }}>
                  {t("overridden")}
                </span>
              )}
            </div>
            <textarea
              value={drafts[key] ?? ""}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
              placeholder={t("placeholder")}
              rows={6}
              className="w-full px-3 py-2 rounded-lg text-xs font-mono"
              style={{ background: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" }}
            />
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => save(key)}
                disabled={busy === key || !drafts[key]?.trim() || !isDirty}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
                style={{ background: "var(--primary)", color: "white", opacity: busy === key || !isDirty ? 0.5 : 1 }}
              >
                {busy === key ? <Loader2 className="w-3 h-3 animate-spin" /> : saved === key ? <Save className="w-3 h-3" /> : <Save className="w-3 h-3" />}
                {saved === key ? t("saved") : t("save")}
              </button>
              {hasOverride && (
                <button
                  onClick={() => reset(key)}
                  disabled={busy === key}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs"
                  style={{ border: "1px solid var(--border)", color: "var(--foreground-muted)" }}
                >
                  <RotateCcw className="w-3 h-3" />
                  {t("reset")}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

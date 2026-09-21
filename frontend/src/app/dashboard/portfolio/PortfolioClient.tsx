"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { Plus, ChevronDown, ChevronUp, Trash2, FileText } from "lucide-react"
import type { Artifact } from "./page"

const TYPES = ["RESUME", "COVER_LETTER", "IDENTITY_STATEMENT", "PITCH", "STAR_STORY", "JOB_PLAN", "OTHER"] as const

export default function PortfolioClient({ initialPortfolio }: { initialPortfolio: Artifact[] }) {
  const t = useTranslations("portfolio")
  const [portfolio, setPortfolio] = useState<Artifact[]>(initialPortfolio)
  const [showForm, setShowForm] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [type, setType] = useState<string>("RESUME")
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    setSaving(true)
    setError("")
    try {
      const res = await apiFetch("/api/portfolio", {
        method: "POST",
        body: JSON.stringify({ type, title: title.trim(), content: content.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? t("error_create"))
        return
      }
      setPortfolio([{ ...data.artifact, versions: [] }, ...portfolio])
      setTitle("")
      setContent("")
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: string) {
    const res = await apiFetch(`/api/portfolio/${id}`, { method: "DELETE" })
    if (res.ok) setPortfolio(portfolio.filter((a) => a.id !== id))
  }

  const grouped = TYPES.map((ty) => ({ type: ty, items: portfolio.filter((a) => a.type === ty) })).filter(
    (g) => g.items.length > 0
  )

  return (
    <div>
      <button
        onClick={() => setShowForm(!showForm)}
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium mb-6"
        style={{ background: "var(--primary)", color: "white" }}
      >
        <Plus className="w-4 h-4" />
        {t("add")}
      </button>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl p-5 mb-6 space-y-3"
          style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
        >
          <div className="flex gap-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="px-3 py-2 rounded-lg text-sm"
              style={{ background: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" }}
            >
              {TYPES.map((ty) => (
                <option key={ty} value={ty}>
                  {t(`types.${ty}`)}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("title_placeholder")}
              className="flex-1 px-3 py-2 rounded-lg text-sm"
              style={{ background: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" }}
            />
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={t("content_placeholder")}
            rows={6}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={{ background: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" }}
          />
          {error && <p className="text-sm" style={{ color: "var(--error)" }}>{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg text-sm font-medium"
            style={{ background: "var(--primary)", color: "white", opacity: saving ? 0.6 : 1 }}
          >
            {saving ? t("saving") : t("save")}
          </button>
        </form>
      )}

      {grouped.length === 0 ? (
        <div
          className="rounded-2xl p-8 text-center"
          style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
        >
          <FileText className="w-8 h-8 mx-auto mb-3" style={{ color: "var(--foreground-muted)" }} />
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("empty")}</p>
        </div>
      ) : (
        grouped.map((group) => (
          <div key={group.type} className="mb-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide mb-3" style={{ color: "var(--foreground-muted)" }}>
              {t(`types.${group.type}`)}
            </h2>
            <div className="space-y-3">
              {group.items.map((artifact) => (
                <div
                  key={artifact.id}
                  className="rounded-2xl p-4"
                  style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      onClick={() => setExpanded(expanded === artifact.id ? null : artifact.id)}
                      className="flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{artifact.title}</span>
                        <span
                          className="text-xs px-2 py-0.5 rounded-full"
                          style={{ background: "rgba(99,102,241,0.12)", color: "var(--primary)" }}
                        >
                          v{artifact.version}
                        </span>
                        {(artifact.versions?.length ?? 0) > 0 && (
                          <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                            {expanded === artifact.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>
                        {new Date(artifact.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      onClick={() => handleDelete(artifact.id)}
                      className="p-1.5 rounded-lg"
                      style={{ color: "var(--error)" }}
                      aria-label={t("delete")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {expanded === artifact.id && (
                    <div className="mt-3 space-y-3">
                      <pre
                        className="text-sm whitespace-pre-wrap rounded-lg p-3"
                        style={{ background: "var(--background)", color: "var(--foreground)" }}
                      >
                        {artifact.content}
                      </pre>
                      {(artifact.versions ?? []).map((v) => (
                        <details key={v.id} className="text-sm">
                          <summary className="cursor-pointer" style={{ color: "var(--foreground-muted)" }}>
                            v{v.version} — {new Date(v.createdAt).toLocaleDateString()}
                          </summary>
                          <pre
                            className="mt-2 whitespace-pre-wrap rounded-lg p-3"
                            style={{ background: "var(--background)", color: "var(--foreground-muted)" }}
                          >
                            {v.content}
                          </pre>
                        </details>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  )
}

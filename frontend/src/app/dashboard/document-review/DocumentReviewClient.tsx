"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { apiUrl, apiFetch } from "@/lib/api"
import { UpgradeBanner } from "@/components/upgrade-banner"
import { FileSearch, Upload, Loader2, CheckCircle, AlertTriangle, Save } from "lucide-react"

type ReviewResult = {
  score: number
  summary: string
  strengths: string[]
  improvements: string[]
  missingKeywords: string[]
  rewrittenExcerpts: { original: string; improved: string; reason: string }[]
}

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
}

export default function DocumentReviewClient() {
  const t = useTranslations("document_review")
  const [documentType, setDocumentType] = useState("RESUME")
  const [text, setText] = useState("")
  const [jobDescription, setJobDescription] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ReviewResult | null>(null)
  const [error, setError] = useState("")
  const [quotaLimit, setQuotaLimit] = useState<number | null>(null)
  const [saved, setSaved] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim() && !file) return
    setLoading(true)
    setError("")
    setResult(null)
    setSaved(false)

    try {
      const form = new FormData()
      form.append("documentType", documentType)
      if (jobDescription.trim()) form.append("jobDescription", jobDescription.trim())
      if (file) form.append("file", file)
      else form.append("text", text.trim())

      const res = await fetch(apiUrl("/api/reviews/document"), {
        method: "POST",
        body: form,
        credentials: "include",
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? t("error"))
        return
      }
      setResult(data.result)
    } finally {
      setLoading(false)
    }
  }

  async function saveAsArtifact() {
    if (!result) return
    const content = [
      `Score: ${result.score}/20`,
      result.summary,
      "",
      ...result.rewrittenExcerpts.map((r) => `${r.original} → ${r.improved}`),
    ].join("\n")
    const res = await apiFetch("/api/portfolio", {
      method: "POST",
      body: JSON.stringify({
        type: documentType === "OTHER" ? "OTHER" : documentType,
        title: `${t(`types.${documentType}`)} — review ${new Date().toLocaleDateString()}`,
        content,
      }),
    })
    if (res.ok) setSaved(true)
  }

  return (
    <div>
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl p-5 mb-6 space-y-4"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        <div className="flex gap-3 flex-wrap">
          <select
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          >
            <option value="RESUME">{t("types.RESUME")}</option>
            <option value="COVER_LETTER">{t("types.COVER_LETTER")}</option>
            <option value="OTHER">{t("types.OTHER")}</option>
          </select>
          <label
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer"
            style={{ ...inputStyle, color: "var(--foreground-muted)" }}
          >
            <Upload className="w-4 h-4" />
            {file ? file.name : t("upload_file")}
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        {!file && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("paste_text")}
            rows={8}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
        )}

        <textarea
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          placeholder={t("job_description")}
          rows={4}
          className="w-full px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />

        {error && <p className="text-sm" style={{ color: "var(--error)" }}>{error}</p>}
        {quotaLimit !== null && <UpgradeBanner limit={quotaLimit} />}

        <button
          type="submit"
          disabled={loading || (!text.trim() && !file) || quotaLimit !== null}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
          style={{ background: "var(--primary)", color: "white", opacity: loading ? 0.6 : 1 }}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
          {loading ? t("analyzing") : t("analyze")}
        </button>
      </form>

      {result && (
        <div className="space-y-4">
          <div
            className="rounded-2xl p-5"
            style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">{t("result_title")}</h2>
              <span
                className="text-lg font-bold px-3 py-1 rounded-full"
                style={{
                  background: result.score >= 14 ? "rgba(34,197,94,0.15)" : result.score >= 10 ? "rgba(234,179,8,0.15)" : "rgba(239,68,68,0.15)",
                  color: result.score >= 14 ? "var(--success)" : result.score >= 10 ? "#eab308" : "var(--error)",
                }}
              >
                {result.score}/20
              </span>
            </div>
            <p className="text-sm leading-relaxed">{result.summary}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" style={{ color: "var(--success)" }} />
                {t("strengths")}
              </h3>
              <ul className="list-disc list-inside text-sm space-y-1" style={{ color: "var(--foreground-muted)" }}>
                {result.strengths.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <h3 className="font-semibold mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" style={{ color: "#eab308" }} />
                {t("improvements")}
              </h3>
              <ul className="list-disc list-inside text-sm space-y-1" style={{ color: "var(--foreground-muted)" }}>
                {result.improvements.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          </div>

          {result.missingKeywords.length > 0 && (
            <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <h3 className="font-semibold mb-2">{t("missing_keywords")}</h3>
              <div className="flex flex-wrap gap-2">
                {result.missingKeywords.map((k, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-1 rounded-full"
                    style={{ background: "rgba(239,68,68,0.12)", color: "var(--error)" }}
                  >
                    {k}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result.rewrittenExcerpts.length > 0 && (
            <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <h3 className="font-semibold mb-3">{t("rewrites")}</h3>
              <div className="space-y-3">
                {result.rewrittenExcerpts.map((r, i) => (
                  <div key={i} className="text-sm">
                    <p className="line-through" style={{ color: "var(--foreground-muted)" }}>{r.original}</p>
                    <p className="mt-1" style={{ color: "var(--success)" }}>{r.improved}</p>
                    <p className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>{r.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={saveAsArtifact}
            disabled={saved}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
            style={{ background: saved ? "var(--surface)" : "var(--primary)", color: saved ? "var(--success)" : "white", border: saved ? "1px solid var(--border)" : "none" }}
          >
            {saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {saved ? t("saved") : t("save_to_portfolio")}
          </button>
        </div>
      )}
    </div>
  )
}

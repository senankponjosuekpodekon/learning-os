"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { ChevronDown, ChevronUp, FileCode2, Loader2 } from "lucide-react"

export type ArtifactSummary = {
  id: string
  title: string
  version: number
  metadata: { projectCode?: string; fileCount?: number } | null
  updatedAt: string
}

type ArtifactDetail = ArtifactSummary & {
  files: { path: string; content: string }[]
}

export function ArtifactProofList({ code, artifacts }: { code: string; artifacts: ArtifactSummary[] }) {
  const t = useTranslations("verify")
  const [openId, setOpenId] = useState<string | null>(null)
  const [details, setDetails] = useState<Record<string, ArtifactDetail>>({})
  const [loading, setLoading] = useState<string | null>(null)

  async function toggle(id: string) {
    if (openId === id) {
      setOpenId(null)
      return
    }
    setOpenId(id)
    if (details[id]) return
    setLoading(id)
    try {
      const res = await apiFetch(`/api/certificate/verify/${code}/artifacts/${id}`, { cache: "no-store" })
      if (res.ok) {
        const data = (await res.json()) as ArtifactDetail
        setDetails((prev) => ({ ...prev, [id]: data }))
      }
    } finally {
      setLoading(null)
    }
  }

  return (
    <section className="mt-6 border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <p className="text-xs uppercase tracking-wide" style={{ color: "var(--primary)" }}>{t("proof_title")}</p>
      <p className="mt-1 text-sm" style={{ color: "var(--foreground-muted)" }}>{t("proof_description")}</p>
      {artifacts.length === 0 ? (
        <p className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>{t("proof_empty")}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {artifacts.map((artifact) => {
            const open = openId === artifact.id
            const detail = details[artifact.id]
            return (
              <li key={artifact.id} className="border rounded-2xl" style={{ borderColor: "var(--border)" }}>
                <button
                  type="button"
                  onClick={() => toggle(artifact.id)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileCode2 className="w-4 h-4 shrink-0" style={{ color: "var(--primary)" }} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{artifact.title}</p>
                      <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                        {t("proof_files_count", { count: artifact.metadata?.fileCount ?? 0 })}
                        {" · "}
                        {new Date(artifact.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs shrink-0" style={{ color: "var(--primary)" }}>
                    {loading === artifact.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : open ? (
                      <>
                        {t("proof_hide")} <ChevronUp className="w-3 h-3" />
                      </>
                    ) : (
                      <>
                        {t("proof_view")} <ChevronDown className="w-3 h-3" />
                      </>
                    )}
                  </span>
                </button>
                {open && detail && (
                  <div className="border-t px-4 py-3 space-y-3" style={{ borderColor: "var(--border)" }}>
                    {detail.files.map((file) => (
                      <div key={file.path}>
                        <p className="text-xs font-mono mb-1" style={{ color: "var(--foreground-muted)" }}>{file.path}</p>
                        <pre
                          className="text-xs font-mono p-3 rounded-xl overflow-x-auto max-h-64"
                          style={{ background: "var(--background)", color: "var(--foreground)" }}
                        >
                          {file.content.length > 4000 ? `${file.content.slice(0, 4000)}\n…` : file.content}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

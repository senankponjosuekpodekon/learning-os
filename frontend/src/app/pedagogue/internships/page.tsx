"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState, useCallback } from "react"
import { apiFetch } from "@/lib/api"

type Internship = {
  id: string
  status: string
  startDate: string | null
  endDate: string | null
  agreementUrl: string | null
  supervisorName: string | null
  supervisorEmail: string | null
  validatedAt: string | null
  company: { name: string }
  jobOffer: { title: string } | null
  user: { id: string; name: string | null; firstName: string | null; email: string }
}

export default function PedagogueInternshipsPage() {
  const t = useTranslations("pedagogue")
  const [internships, setInternships] = useState<Internship[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    const res = await apiFetch("/api/internships")
    const data = (await res.json()) as { internships: Internship[] }
    if (res.ok) setInternships(data.internships ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function validate(id: string) {
    const res = await apiFetch(`/api/internships/${id}/validate`, { method: "PATCH" })
    if (res.ok) await load()
  }

  const statusLabels: Record<string, string> = {
    PENDING: t("status_PENDING"),
    ONGOING: t("status_ONGOING"),
    COMPLETED: t("status_COMPLETED"),
    CANCELLED: t("status_CANCELLED"),
  }

  if (loading) return <div className="p-4 md:p-8">{t("internships_loading")}</div>

  return (
    <main className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{t("internships_title")}</h1>

      {internships.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          {t("internships_empty")}
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {internships.map((i) => (
              <div key={i.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-sm">
                    {i.user.firstName ?? i.user.name ?? i.user.email} — {i.company.name}
                  </div>
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                    {i.jobOffer?.title ?? t("internship_default")} · {statusLabels[i.status] ?? i.status}
                    {i.supervisorName && ` · ${t("tutor", { name: i.supervisorName })}`}
                  </div>
                  {i.agreementUrl && (
                    <a href={i.agreementUrl} target="_blank" rel="noreferrer" className="text-xs hover:underline" style={{ color: "var(--primary)" }}>
                      {t("view_agreement")}
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {i.status === "PENDING" && i.agreementUrl && (
                    <button
                      onClick={() => validate(i.id)}
                      className="text-xs text-white px-3 py-1.5 rounded-lg font-medium"
                      style={{ background: "var(--success)" }}
                    >
                      {t("validate")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}

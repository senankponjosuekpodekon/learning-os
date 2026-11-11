"use client"

import { useEffect, useState, useCallback } from "react"
import { useTranslations, useLocale } from "next-intl"
import { apiFetch } from "@/lib/api"
import { useAppStore } from "@/lib/store"
import UploadWidget from "@/components/UploadWidget"

type Internship = {
  id: string
  status: string
  startDate: string | null
  endDate: string | null
  agreementUrl: string | null
  supervisorName: string | null
  supervisorEmail: string | null
  company: { name: string }
  jobOffer: { title: string } | null
}

export default function InternshipPage() {
  const t = useTranslations("internship")
  const locale = useLocale()
  const user = useAppStore((s) => s.user)
  const [internship, setInternship] = useState<Internship | null>(null)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ supervisorName: "", supervisorEmail: "", agreementUrl: "" })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const res = await apiFetch("/api/internships")
    const data = (await res.json()) as { internships: Internship[] }
    if (res.ok && data.internships?.length) {
      const i = data.internships[0]
      setInternship(i)
      setForm({
        supervisorName: i.supervisorName ?? "",
        supervisorEmail: i.supervisorEmail ?? "",
        agreementUrl: i.agreementUrl ?? "",
      })
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function saveAgreement() {
    if (!internship) return
    setSaving(true)
    const res = await apiFetch(`/api/internships/${internship.id}/agreement`, {
      method: "PATCH",
      body: JSON.stringify(form),
    })
    if (res.ok) await load()
    setSaving(false)
  }

  const statusLabels: Record<string, string> = {
    PENDING: t("status_PENDING"),
    ONGOING: t("status_ONGOING"),
    COMPLETED: t("status_COMPLETED"),
    CANCELLED: t("status_CANCELLED"),
  }

  if (loading) return <div className="p-4 md:p-8">{t("loading")}</div>

  if (!internship) {
    return (
      <main className="p-4 md:p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {t("no_internship")}
        </p>
      </main>
    )
  }

  return (
    <main className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {internship.company.name} — {internship.jobOffer?.title ?? t("internship_default")}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="rounded-2xl p-4 border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs uppercase" style={{ color: "var(--foreground-muted)" }}>{t("status")}</div>
          <div className="font-semibold">{statusLabels[internship.status] ?? internship.status}</div>
        </div>
        <div className="rounded-2xl p-4 border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs uppercase" style={{ color: "var(--foreground-muted)" }}>{t("period")}</div>
          <div className="font-semibold">
            {internship.startDate ? new Date(internship.startDate).toLocaleDateString(locale) : "—"} →{" "}
            {internship.endDate ? new Date(internship.endDate).toLocaleDateString(locale) : "—"}
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-6 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="font-semibold mb-4">{t("agreement")}</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t("supervisor")}</label>
            <input
              value={form.supervisorName}
              onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
              placeholder={t("supervisor_name_placeholder")}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-2"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />
            <input
              value={form.supervisorEmail}
              onChange={(e) => setForm({ ...form, supervisorEmail: e.target.value })}
              placeholder={t("supervisor_email_placeholder")}
              type="email"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t("agreement_pdf")}</label>
            {form.agreementUrl ? (
              <a href={form.agreementUrl} target="_blank" rel="noreferrer" className="text-sm block mb-2 hover:underline" style={{ color: "var(--primary)" }}>
                {t("view_agreement")}
              </a>
            ) : null}
            <UploadWidget
              type="internshipAgreement"
              onUpload={(url) => setForm({ ...form, agreementUrl: url })}
            />
          </div>

          <button
            onClick={saveAgreement}
            disabled={saving || !form.agreementUrl}
            className="text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60"
            style={{ background: "var(--primary)" }}
          >
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </div>
    </main>
  )
}

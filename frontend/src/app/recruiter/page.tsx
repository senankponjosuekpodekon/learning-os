"use client"
import { apiFetch } from "@/lib/api"

import { useEffect, useState, useCallback } from "react"
import { useTranslations, useLocale } from "next-intl"
import { Briefcase, Users, Plus, Trash2, ChevronDown, ChevronUp, Loader2 } from "lucide-react"

type Application = {
  id: string
  status: string
  appliedAt: string
  notes: string | null
  recruiterNotes: string | null
  jobOffer?: { id: string; title: string }
  user: {
    id: string
    name: string | null
    firstName: string | null
    lastName: string | null
    email: string | null
    enrollments: Array<{ gpa: { currentGpa: number } | null; seriousnessScore: { total: number } | null }>
  }
}

type Offer = {
  id: string
  title: string
  description: string
  requirements: string | null
  location: string | null
  contractType: string | null
  durationMonths: number | null
  minGpa: number | null
  minSeriousness: number | null
  status: string
  createdAt: string
  _count?: { applications: number }
  applications?: Application[]
}

const inputClass = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }

export default function RecruiterDashboardPage() {
  const t = useTranslations("recruiter")
  const locale = useLocale()
  const [offers, setOffers] = useState<Offer[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<"offers" | "candidates">("offers")
  const [expanded, setExpanded] = useState<string | null>(null)
  const [form, setForm] = useState({
    title: "",
    description: "",
    requirements: "",
    location: "",
    contractType: "",
    durationMonths: "",
    minGpa: "",
    minSeriousness: "",
  })
  const [saving, setSaving] = useState(false)
  const [updating, setUpdating] = useState<string | null>(null)

  const loadOffers = useCallback(async () => {
    const res = await apiFetch("/api/recruiter/offers")
    if (res.ok) {
      const data = await res.json()
      setOffers(data.offers ?? [])
    }
  }, [])

  const loadApplications = useCallback(async () => {
    const res = await apiFetch("/api/recruiter/applications")
    if (res.ok) {
      const data = await res.json()
      setApplications(data.applications ?? [])
    }
  }, [])

  useEffect(() => {
    let mounted = true
    Promise.all([
      apiFetch("/api/recruiter/offers").then((res) => res.json()).catch(() => ({ offers: [] })),
      apiFetch("/api/recruiter/applications").then((res) => res.json()).catch(() => ({ applications: [] })),
    ]).then(([offersData, appsData]) => {
      if (!mounted) return
      setOffers(offersData.offers ?? [])
      setApplications(appsData.applications ?? [])
      setLoading(false)
    })
    return () => { mounted = false }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.description) return
    setSaving(true)
    const res = await apiFetch("/api/recruiter/offers", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        durationMonths: form.durationMonths ? Number(form.durationMonths) : null,
        minGpa: form.minGpa ? Number(form.minGpa) : null,
        minSeriousness: form.minSeriousness ? Number(form.minSeriousness) : null,
      }),
    })
    if (res.ok) {
      setForm({ title: "", description: "", requirements: "", location: "", contractType: "", durationMonths: "", minGpa: "", minSeriousness: "" })
      await loadOffers()
    }
    setSaving(false)
  }

  const toggleOffer = async (id: string) => {
    if (expanded === id) {
      setExpanded(null)
      return
    }
    setExpanded(id)
    const offer = offers.find((o) => o.id === id)
    if (!offer?.applications) {
      const res = await apiFetch(`/api/recruiter/offers/${id}`)
      if (res.ok) {
        const data = await res.json()
        setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, applications: data.offer.applications } : o)))
      }
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t("delete_confirm"))) return
    const res = await apiFetch(`/api/recruiter/offers/${id}`, { method: "DELETE" })
    if (res.ok) await loadOffers()
  }

  const updateApplication = async (applicationId: string, status: string, recruiterNotes: string) => {
    setUpdating(applicationId)
    const res = await apiFetch(`/api/recruiter/applications/${applicationId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, recruiterNotes }),
    })
    if (res.ok) {
      await loadApplications()
      if (expanded) await loadOffers()
    }
    setUpdating(null)
  }

  const statCards = [
    { label: t("active_offers"), value: offers.filter((o) => o.status === "OPEN").length, icon: Briefcase },
    { label: t("applications_received"), value: applications.length, icon: Users },
  ]

  return (
    <div className="max-w-5xl mx-auto">
      <h1 data-testid="recruiter-heading" className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>{t("subtitle")}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        {statCards.map((s) => (
          <div key={s.label} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-3 mb-2">
              <s.icon className="w-5 h-5" style={{ color: "var(--primary)" }} />
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{s.label}</div>
            </div>
            <div className="text-3xl font-bold">{loading ? "—" : s.value}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-1 mb-6 border-b" style={{ borderColor: "var(--border)" }}>
        <button onClick={() => setTab("offers")} className="px-4 py-2 text-sm font-medium" style={{ color: tab === "offers" ? "var(--primary)" : "var(--foreground-muted)", borderBottom: `2px solid ${tab === "offers" ? "var(--primary)" : "transparent"}` } }>{t("tab_offers")}</button>
        <button onClick={() => setTab("candidates")} className="px-4 py-2 text-sm font-medium" style={{ color: tab === "candidates" ? "var(--primary)" : "var(--foreground-muted)", borderBottom: `2px solid ${tab === "candidates" ? "var(--primary)" : "transparent"}` } }>{t("tab_candidates")}</button>
      </div>

      {tab === "offers" && (
        <div className="space-y-6">
          <form onSubmit={handleSubmit} className="border rounded-2xl p-5 space-y-3" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>{t("new_offer")}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input className={inputClass} style={inputStyle} placeholder={t("title_placeholder")} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <input className={inputClass} style={inputStyle} placeholder={t("contract_placeholder")} value={form.contractType} onChange={(e) => setForm({ ...form, contractType: e.target.value })} />
            </div>
            <input className={inputClass} style={inputStyle} placeholder={t("location_placeholder")} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            <textarea className={inputClass} style={inputStyle} placeholder={t("description_placeholder")} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <textarea className={inputClass} style={inputStyle} placeholder={t("requirements_placeholder")} rows={2} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input className={inputClass} style={inputStyle} placeholder={t("duration_placeholder")} type="number" value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} />
              <input className={inputClass} style={inputStyle} placeholder={t("min_gpa_placeholder")} type="number" step="0.1" value={form.minGpa} onChange={(e) => setForm({ ...form, minGpa: e.target.value })} />
              <input className={inputClass} style={inputStyle} placeholder={t("min_seriousness_placeholder")} type="number" value={form.minSeriousness} onChange={(e) => setForm({ ...form, minSeriousness: e.target.value })} />
            </div>
            <button disabled={saving} type="submit" className="flex items-center gap-2 text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60" style={{ background: "var(--primary)" }}>
              <Plus className="w-4 h-4" /> {saving ? t("publishing") : t("publish")}
            </button>
          </form>

          {loading ? (
            <div className="text-center py-8">{t("loading")}</div>
          ) : offers.length === 0 ? (
            <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>{t("no_offers")}</div>
          ) : (
            <div className="space-y-3">
              {offers.map((offer) => (
                <div key={offer.id} className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <div className="p-5 flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="font-semibold text-sm">{offer.title}</div>
                      <div className="text-xs mb-2" style={{ color: "var(--foreground-muted)" }}>
                        {offer.contractType} {offer.location && `· ${offer.location}`} {offer.durationMonths && `· ${t("months", { count: offer.durationMonths })}`}
                        {offer.minGpa ? ` · ${t("gpa_label", { value: offer.minGpa })}` : ""} {offer.minSeriousness ? ` · ${t("seriousness_label", { value: offer.minSeriousness })}` : ""}
                      </div>
                      <p className="text-sm line-clamp-2" style={{ color: "var(--foreground-muted)" }}>{offer.description}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: offer.status === "OPEN" ? "rgba(16,185,129,0.1)" : "rgba(107,114,128,0.1)", color: offer.status === "OPEN" ? "var(--success)" : "var(--foreground-muted)" }}>
                        {offer.status === "OPEN" ? t("status_open") : offer.status === "PAUSED" ? t("status_paused") : t("status_closed")}
                      </span>
                      <button onClick={() => handleDelete(offer.id)} className="p-1.5 rounded-lg" style={{ color: "var(--error)" }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <button onClick={() => toggleOffer(offer.id)} className="w-full flex items-center justify-center gap-1 py-2 text-xs" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                    {expanded === offer.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {t("candidates_count", { count: offer._count?.applications ?? 0 })}
                  </button>

                  {expanded === offer.id && (
                    <div className="p-5 border-t" style={{ borderColor: "var(--border)" }}>
                      {offer.applications?.length === 0 ? (
                        <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("no_applications_yet")}</div>
                      ) : (
                        <div className="space-y-3">
                          {offer.applications?.map((app) => <ApplicationCard locale={locale} key={app.id} app={app} onUpdate={updateApplication} updating={updating === app.id} />)}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "candidates" && (
        <div className="space-y-3">
          {loading ? (
            <div className="text-center py-8">{t("loading")}</div>
          ) : applications.length === 0 ? (
            <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>{t("no_applications_received")}</div>
          ) : (
            applications.map((app) => <ApplicationCard locale={locale} key={app.id} app={app} onUpdate={updateApplication} updating={updating === app.id} showOffer />)
          )}
        </div>
      )}
    </div>
  )
}

function ApplicationCard({ app, onUpdate, updating, showOffer = false, locale }: { app: Application; onUpdate: (id: string, status: string, notes: string) => void; updating: boolean; showOffer?: boolean; locale: string }) {
  const t = useTranslations("recruiter")
  const [status, setStatus] = useState(app.status)
  const [notes, setNotes] = useState(app.recruiterNotes ?? "")
  const gpa = app.user.enrollments[0]?.gpa?.currentGpa
  const seriousness = app.user.enrollments[0]?.seriousnessScore?.total

  return (
    <div className="border rounded-2xl p-4" style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="text-sm font-medium">{app.user.firstName ?? app.user.name} {app.user.lastName}</div>
          <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{app.user.email}</div>
          {showOffer && app.jobOffer && <div className="text-xs mt-1" style={{ color: "var(--primary)" }}>{app.jobOffer.title}</div>}
        </div>
        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{new Date(app.appliedAt).toLocaleDateString(locale)}</div>
      </div>
      <div className="flex flex-wrap gap-3 text-xs mb-3">
        {gpa !== undefined && gpa !== null && <span style={{ color: "var(--foreground)" }}>{t("gpa_label", { value: gpa.toFixed(1) })}</span>}
        {seriousness !== undefined && seriousness !== null && <span style={{ color: "var(--foreground)" }}>{t("seriousness_label", { value: seriousness })}</span>}
      </div>
      {app.notes && <div className="text-xs mb-3" style={{ color: "var(--foreground-muted)" }}>{t("message_label", { message: app.notes })}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
        <select
          value={status}
          disabled={updating}
          onChange={(e) => { setStatus(e.target.value); onUpdate(app.id, e.target.value, notes) }}
          className="px-3 py-2 rounded-lg text-xs outline-none border"
          style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
        >
          <option value="PENDING">{t("status_PENDING")}</option>
          <option value="REVIEWING">{t("status_REVIEWING")}</option>
          <option value="ACCEPTED">{t("status_ACCEPTED")}</option>
          <option value="REJECTED">{t("status_REJECTED")}</option>
          <option value="WITHDRAWN">{t("status_WITHDRAWN")}</option>
        </select>
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={() => onUpdate(app.id, status, notes)}
        placeholder={t("notes_placeholder")}
        rows={2}
        className="w-full px-3 py-2 rounded-lg text-xs outline-none border"
        style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
      />
      {updating && <Loader2 className="w-3.5 h-3.5 animate-spin mt-2" style={{ color: "var(--primary)" }} />}
    </div>
  )
}

"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations, useLocale } from "next-intl"
import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { Calendar, Plus, Trash2, Video } from "lucide-react"

export default function PromoEventsPage() {
  const t = useTranslations("admin_promo")
  const locale = useLocale()
  const params = useParams()
  const promoId = params.id as string

  const [events, setEvents] = useState<Array<{
    id: string
    title: string
    description: string | null
    type: string
    scheduledAt: string
    durationMin: number
    meetingUrl: string | null
  }>>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "WEBINAR",
    scheduledAt: "",
    durationMin: 60,
    meetingUrl: "",
  })
  const [saving, setSaving] = useState(false)

  const loadEvents = useCallback(async () => {
    const res = await apiFetch(`/api/admin/promos/${promoId}/events`)
    if (res.ok) {
      const data = await res.json()
      setEvents(data.events ?? [])
    }
    setLoading(false)
  }, [promoId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEvents()
  }, [loadEvents])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.scheduledAt) return
    setSaving(true)
    const res = await apiFetch(`/api/admin/promos/${promoId}/events`, {
      method: "POST",
      body: JSON.stringify(form),
    })
    if (res.ok) {
      setForm({ title: "", description: "", type: "WEBINAR", scheduledAt: "", durationMin: 60, meetingUrl: "" })
      await loadEvents()
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t("delete_event_confirm"))) return
    const res = await apiFetch(`/api/admin/promos/${promoId}/events/${id}`, { method: "DELETE" })
    if (res.ok) await loadEvents()
  }

  const inputClass = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
  const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{t("events_title")}</h1>

      <form onSubmit={handleSubmit} className="border rounded-2xl p-6 space-y-4 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>{t("new_event")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input className={inputClass} style={inputStyle} placeholder={t("event_title_placeholder")} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <select className={inputClass} style={inputStyle} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="MEETUP">{t("event_type_meetup")}</option>
            <option value="FRIDAY_WRAP">{t("event_type_friday_wrap")}</option>
            <option value="DEMO_DAY">{t("event_type_demo_day")}</option>
            <option value="HACKATHON">{t("event_type_hackathon")}</option>
            <option value="COMPANY_VISIT">{t("event_type_company_visit")}</option>
          </select>
        </div>
        <input className={inputClass} style={inputStyle} placeholder={t("event_description_placeholder")} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input type="datetime-local" className={inputClass} style={inputStyle} value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
          <input type="number" className={inputClass} style={inputStyle} placeholder={t("event_duration_placeholder")} value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })} />
          <input className={inputClass} style={inputStyle} placeholder={t("event_meeting_url_placeholder")} value={form.meetingUrl} onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })} />
        </div>
        <button disabled={saving} className="flex items-center gap-2 text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60" style={{ background: "var(--primary)" }}>
          <Plus className="w-4 h-4" /> {saving ? t("creating_event") : t("create_event")}
        </button>
      </form>

      {loading ? (
        <div className="text-center py-8 text-sm" style={{ color: "var(--foreground-muted)" }}>{t("loading")}</div>
      ) : events.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium mb-1">{t("empty_events_title")}</div>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("empty_events_description")}</div>
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {events.map((event) => (
              <div key={event.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{event.title}</div>
                  <div className="text-xs mt-0.5 flex items-center gap-3" style={{ color: "var(--foreground-muted)" }}>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(event.scheduledAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}</span>
                    <span>{event.durationMin} min</span>
                    {event.meetingUrl && <a href={event.meetingUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1" style={{ color: "var(--primary)" }}><Video className="w-3 h-3" /> {t("video")}</a>}
                  </div>
                </div>
                <button onClick={() => handleDelete(event.id)} className="p-1.5 rounded-lg hover:opacity-70" style={{ color: "var(--error)" }}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

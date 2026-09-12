"use client"

import { useEffect, useState, useCallback } from "react"
import { apiFetch, API_URL } from "@/lib/api"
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
    PENDING: "En attente",
    ONGOING: "En cours",
    COMPLETED: "Terminé",
    CANCELLED: "Annulé",
  }

  if (loading) return <div className="p-4 md:p-8">Chargement...</div>

  if (!internship) {
    return (
      <main className="p-4 md:p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Mon stage</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          Tu n&apos;as pas encore de stage validé. Postule aux offres disponibles.
        </p>
      </main>
    )
  }

  return (
    <main className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Mon stage</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {internship.company.name} — {internship.jobOffer?.title ?? "Stage"}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="rounded-2xl p-4 border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs uppercase" style={{ color: "var(--foreground-muted)" }}>Statut</div>
          <div className="font-semibold">{statusLabels[internship.status] ?? internship.status}</div>
        </div>
        <div className="rounded-2xl p-4 border" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs uppercase" style={{ color: "var(--foreground-muted)" }}>Période</div>
          <div className="font-semibold">
            {internship.startDate ? new Date(internship.startDate).toLocaleDateString("fr-FR") : "—"} →{" "}
            {internship.endDate ? new Date(internship.endDate).toLocaleDateString("fr-FR") : "—"}
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-6 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="font-semibold mb-4">Convention de stage</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Tuteur entreprise</label>
            <input
              value={form.supervisorName}
              onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
              placeholder="Nom du tuteur"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-2"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />
            <input
              value={form.supervisorEmail}
              onChange={(e) => setForm({ ...form, supervisorEmail: e.target.value })}
              placeholder="Email du tuteur"
              type="email"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Convention signée (PDF)</label>
            {form.agreementUrl ? (
              <a href={form.agreementUrl} target="_blank" rel="noreferrer" className="text-sm block mb-2 hover:underline" style={{ color: "var(--primary)" }}>
                Voir la convention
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
            {saving ? "Enregistrement..." : "Envoyer pour validation"}
          </button>
        </div>
      </div>
    </main>
  )
}

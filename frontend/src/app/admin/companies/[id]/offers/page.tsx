"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { Plus, Trash2, Users } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

const inputClass = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }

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
}

type Candidate = {
  id: string
  name: string | null
  email: string | null
  gpa: number
  seriousness: number
  completedModules: number
  track: string
  domain: string
  skills: string[]
  score: number
  hasApplied: boolean
}

export default function AdminCompanyOffersPage() {
  const { id } = useParams<{ id: string }>()
  const [offers, setOffers] = useState<Offer[]>([])
  const [company, setCompany] = useState<{ name: string } | null>(null)
  const [loading, setLoading] = useState(true)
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
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [candidateOfferId, setCandidateOfferId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch(`${apiUrl}/api/admin/companies/${id}/offers`, { credentials: "include" })
    if (res.ok) {
      const data = await res.json()
      setOffers(data.offers ?? [])
      setCompany(data.company ?? null)
    }
    setLoading(false)
  }, [id])

  useEffect(() => {
    let mounted = true
    fetch(`${apiUrl}/api/admin/companies/${id}/offers`, { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return
        setOffers(data.offers ?? [])
        setCompany(data.company ?? null)
        setLoading(false)
      })
    return () => { mounted = false }
  }, [id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.description) return
    setSaving(true)
    const res = await fetch(`${apiUrl}/api/admin/companies/${id}/offers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        ...form,
        durationMonths: form.durationMonths ? Number(form.durationMonths) : null,
        minGpa: form.minGpa ? Number(form.minGpa) : null,
        minSeriousness: form.minSeriousness ? Number(form.minSeriousness) : null,
      }),
    })
    if (res.ok) {
      setForm({ title: "", description: "", requirements: "", location: "", contractType: "", durationMonths: "", minGpa: "", minSeriousness: "" })
      await load()
    }
    setSaving(false)
  }

  const handleDelete = async (offerId: string) => {
    if (!confirm("Supprimer cette offre ?")) return
    const res = await fetch(`${apiUrl}/api/admin/offers/${offerId}`, { method: "DELETE", credentials: "include" })
    if (res.ok) await load()
  }

  const loadCandidates = async (offerId: string) => {
    setCandidateOfferId(offerId)
    setCandidates(null)
    const res = await fetch(`${apiUrl}/api/admin/offers/${offerId}/candidates`, { credentials: "include" })
    if (res.ok) {
      const data = await res.json()
      setCandidates(data.candidates ?? [])
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">Offres · {company?.name ?? "Entreprise"}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        Gère les offres et découvre les apprenants qui correspondent aux critères.
      </p>

      <form onSubmit={handleSubmit} className="border rounded-2xl p-6 space-y-4 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>Nouvelle offre</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input className={inputClass} style={inputStyle} placeholder="Titre *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={inputClass} style={inputStyle} placeholder="Type de contrat" value={form.contractType} onChange={(e) => setForm({ ...form, contractType: e.target.value })} />
        </div>
        <input className={inputClass} style={inputStyle} placeholder="Localisation" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        <textarea className={inputClass} style={inputStyle} placeholder="Description *" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <textarea className={inputClass} style={inputStyle} placeholder="Prérequis" rows={2} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input className={inputClass} style={inputStyle} placeholder="Durée (mois)" type="number" value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} />
          <input className={inputClass} style={inputStyle} placeholder="GPA min" type="number" step="0.1" value={form.minGpa} onChange={(e) => setForm({ ...form, minGpa: e.target.value })} />
          <input className={inputClass} style={inputStyle} placeholder="Sérieux min" type="number" value={form.minSeriousness} onChange={(e) => setForm({ ...form, minSeriousness: e.target.value })} />
        </div>
        <button disabled={saving} type="submit" className="flex items-center gap-2 text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60" style={{ background: "var(--primary)" }}>
          <Plus className="w-4 h-4" /> {saving ? "Création..." : "Créer"}
        </button>
      </form>

      {loading ? (
        <div className="text-center py-8">Chargement...</div>
      ) : offers.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          Aucune offre pour cette entreprise.
        </div>
      ) : (
        <div className="space-y-4">
          {offers.map((offer) => (
            <div key={offer.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="font-bold">{offer.title}</div>
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                    {offer.contractType} {offer.location && `· ${offer.location}`} {offer.durationMonths && `· ${offer.durationMonths} mois`}
                    {offer.minGpa ? ` · GPA ${offer.minGpa}` : ""}
                    {offer.minSeriousness ? ` · Sérieux ${offer.minSeriousness}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => loadCandidates(offer.id)} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border" style={{ borderColor: "var(--border)", color: "var(--primary)" }}>
                    <Users className="w-3 h-3" /> Candidats
                  </button>
                  <button onClick={() => handleDelete(offer.id)} className="p-1.5 rounded-lg" style={{ color: "var(--error)" }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{offer.description}</p>

              {candidateOfferId === offer.id && candidates && (
                <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                  <h3 className="text-sm font-semibold mb-3">Apprenants recommandés</h3>
                  {candidates.length === 0 ? (
                    <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Aucun apprenant ne correspond aux critères.</div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {candidates.map((c) => (
                        <div key={c.id} className="flex items-center justify-between gap-3 text-sm px-3 py-2 rounded-lg" style={{ background: "var(--surface-2)" }}>
                          <div>
                            <div className="font-medium">{c.name ?? c.email}</div>
                            <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                              {c.track} · GPA {c.gpa.toFixed(1)} · Sérieux {c.seriousness} · {c.completedModules} modules
                            </div>
                            {c.skills.length > 0 && (
                              <div className="text-xs mt-1" style={{ color: "var(--primary)" }}>{c.skills.join(", ")}</div>
                            )}
                          </div>
                          {c.hasApplied && (
                            <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(16,185,129,0.1)", color: "var(--success)" }}>A postulé</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

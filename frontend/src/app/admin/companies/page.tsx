"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { Building2, Plus, Trash2, Briefcase } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default function AdminCompaniesPage() {
  const [companies, setCompanies] = useState<Array<{ id: string; name: string; isPartner: boolean; website: string | null }>>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ name: "", description: "", website: "", isPartner: false })
  const [saving, setSaving] = useState(false)

  const loadCompanies = useCallback(async () => {
    const res = await fetch(`${apiUrl}/api/admin/companies`, { credentials: "include" })
    if (res.ok) {
      const data = await res.json()
      setCompanies(data.companies ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadCompanies()
  }, [loadCompanies])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name) return
    setSaving(true)
    const res = await fetch(`${apiUrl}/api/admin/companies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(form),
    })
    if (res.ok) {
      setForm({ name: "", description: "", website: "", isPartner: false })
      await loadCompanies()
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Supprimer cette entreprise ?")) return
    const res = await fetch(`${apiUrl}/api/admin/companies/${id}`, { method: "DELETE", credentials: "include" })
    if (res.ok) await loadCompanies()
  }

  const inputClass = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
  const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Entreprises partenaires</h1>

      <form onSubmit={handleSubmit} className="border rounded-2xl p-6 space-y-4 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>Nouvelle entreprise</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input className={inputClass} style={inputStyle} placeholder="Nom *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={inputClass} style={inputStyle} placeholder="Site web" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
        </div>
        <input className={inputClass} style={inputStyle} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isPartner} onChange={(e) => setForm({ ...form, isPartner: e.target.checked })} />
          Partenaire
        </label>
        <button disabled={saving} type="submit" className="flex items-center gap-2 text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60" style={{ background: "var(--primary)" }}>
          <Plus className="w-4 h-4" /> {saving ? "Création..." : "Créer"}
        </button>
      </form>

      {loading ? (
        <div className="text-center py-8">Chargement...</div>
      ) : companies.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Building2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium">Aucune entreprise</div>
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {companies.map((c) => (
              <div key={c.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-sm">{c.name}</div>
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{c.isPartner ? "Partenaire" : "Non partenaire"} {c.website && `· ${c.website}`}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/admin/companies/${c.id}/offers`} className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg border" style={{ borderColor: "var(--border)", color: "var(--primary)" }}>
                    <Briefcase className="w-3.5 h-3.5" /> Offres
                  </Link>
                  <button onClick={() => handleDelete(c.id)} className="p-1.5 rounded-lg" style={{ color: "var(--error)" }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

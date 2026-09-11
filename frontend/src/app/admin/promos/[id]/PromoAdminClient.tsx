"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Save, UserPlus, Trash2, Search } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type User = { id: string; name: string | null; firstName: string | null; lastName: string | null; email: string }
type Member = { id: string; joinedAt: string; user: User & { enrollments: Array<{ gpa: { currentGpa: number } | null }> } }
type Track = { id: string; name: string; domain: { name: string } }
type Promo = {
  id: string; name: string; status: string; maxSize: number
  startDate: string; endDate: string | null; trackId: string
  members: Member[]
}

const STATUS_OPTIONS = ["UPCOMING", "ACTIVE", "COMPLETED"]

export default function PromoAdminClient({
  promo, tracks, allUsers,
}: {
  promo: Promo | null
  tracks: Track[]
  allUsers: User[]
}) {
  const router = useRouter()
  const isNew = !promo

  const [form, setForm] = useState({
    name: promo?.name ?? "",
    trackId: promo?.trackId ?? tracks[0]?.id ?? "",
    status: promo?.status ?? "UPCOMING",
    maxSize: promo?.maxSize ?? 30,
    startDate: promo?.startDate ? promo.startDate.slice(0, 10) : "",
    endDate: promo?.endDate ? promo.endDate.slice(0, 10) : "",
  })

  const [members, setMembers] = useState<Member[]>(promo?.members ?? [])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [search, setSearch] = useState("")
  const [addingUser, setAddingUser] = useState(false)

  const memberIds = new Set(members.map((m) => m.user.id))
  const filteredUsers = allUsers.filter(
    (u) =>
      !memberIds.has(u.id) &&
      (u.name?.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase()))
  )

  const handleSave = async () => {
    setError(""); setSuccess("")
    if (!form.name || !form.trackId || !form.startDate) {
      setError("Nom, parcours et date de démarrage requis.")
      return
    }
    setSaving(true)
    try {
      const res = await fetch(
        isNew ? `${apiUrl}/api/admin/promos` : `${apiUrl}/api/admin/promos/${promo!.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ ...form, maxSize: Number(form.maxSize) }),
        }
      )
      const data = await res.json()
      if (!res.ok) { setError(data.error ?? "Erreur."); return }
      setSuccess(isNew ? "Promotion créée !" : "Mise à jour enregistrée !")
      if (isNew) router.push(`/admin/promos/${data.id}`)
    } finally {
      setSaving(false)
    }
  }

  const handleAddMember = async (userId: string) => {
    setAddingUser(true)
    const res = await fetch(`${apiUrl}/api/admin/promos/${promo!.id}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ userId }),
    })
    if (res.ok) {
      const newMember = await res.json()
      setMembers((prev) => [...prev, newMember])
      setSearch("")
    }
    setAddingUser(false)
  }

  const handleRemoveMember = async (memberId: string) => {
    const res = await fetch(`${apiUrl}/api/admin/promos/${promo!.id}/members/${memberId}`, { method: "DELETE", credentials: "include" })
    if (res.ok) setMembers((prev) => prev.filter((m) => m.id !== memberId))
  }

  const inputClass = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
  const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }

  return (
    <div className="space-y-6">
      {/* Formulaire promo */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
          Informations
        </h2>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Nom *</label>
            <input className={inputClass} style={inputStyle} value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Promo Septembre 2026" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Parcours *</label>
            <select className={inputClass} style={inputStyle} value={form.trackId}
              onChange={(e) => setForm({ ...form, trackId: e.target.value })}>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>{t.domain.name} › {t.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5">Statut</label>
            <select className={inputClass} style={inputStyle} value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Taille max</label>
            <input type="number" className={inputClass} style={inputStyle} value={form.maxSize}
              onChange={(e) => setForm({ ...form, maxSize: Number(e.target.value) })} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5">Date de début *</label>
            <input type="date" className={inputClass} style={inputStyle} value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </div>
        </div>

        {error && (
          <div className="text-sm px-4 py-3 rounded-xl" style={{ background: "rgba(239,68,68,0.08)", color: "var(--error)" }}>
            {error}
          </div>
        )}
        {success && (
          <div className="text-sm px-4 py-3 rounded-xl" style={{ background: "rgba(16,185,129,0.08)", color: "var(--success)" }}>
            {success}
          </div>
        )}

        <div className="flex justify-end">
          <button onClick={handleSave} disabled={saving}
            className="flex items-center gap-2 text-sm text-white px-5 py-2.5 rounded-xl font-medium disabled:opacity-60"
            style={{ background: "var(--primary)" }}>
            <Save className="w-4 h-4" />
            {saving ? "Enregistrement..." : isNew ? "Créer la promo" : "Enregistrer"}
          </button>
        </div>
      </div>

      {/* Membres — seulement si promo existante */}
      {!isNew && (
        <div className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
              Membres ({members.length}/{form.maxSize})
            </h2>
          </div>

          {/* Recherche + ajout */}
          <div className="mb-4">
            <div className="flex items-center gap-2 border rounded-xl px-3 py-2 mb-2"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
              <Search className="w-4 h-4 flex-shrink-0" style={{ color: "var(--foreground-muted)" }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un apprenant à ajouter..."
                className="flex-1 bg-transparent text-sm outline-none"
                style={{ color: "var(--foreground)" }}
              />
            </div>

            {search.length > 1 && filteredUsers.length > 0 && (
              <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}>
                {filteredUsers.slice(0, 6).map((u) => (
                  <div key={u.id} className="flex items-center justify-between px-4 py-2.5 border-b last:border-0"
                    style={{ borderColor: "var(--border)" }}>
                    <div>
                      <div className="text-sm font-medium">
                        {u.firstName && u.lastName ? `${u.firstName} ${u.lastName}` : u.name ?? "—"}
                      </div>
                      <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{u.email}</div>
                    </div>
                    <button
                      onClick={() => handleAddMember(u.id)}
                      disabled={addingUser}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white disabled:opacity-50"
                      style={{ background: "var(--primary)" }}
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Ajouter
                    </button>
                  </div>
                ))}
              </div>
            )}
            {search.length > 1 && filteredUsers.length === 0 && (
              <div className="text-xs px-3 py-2" style={{ color: "var(--foreground-muted)" }}>
                Aucun apprenant trouvé ou déjà membre.
              </div>
            )}
          </div>

          {/* Liste membres */}
          <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--border)" }}>
            {members.length === 0 ? (
              <div className="text-center py-8 text-sm" style={{ color: "var(--foreground-muted)" }}>
                Aucun membre — commence par en ajouter.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {members.map((m) => {
                  const gpa = m.user.enrollments[0]?.gpa?.currentGpa
                  return (
                    <div key={m.id} className="flex items-center gap-4 px-4 py-3">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                        style={{ background: "var(--primary)" }}
                      >
                        {(m.user.firstName ?? m.user.name ?? "?")[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">
                          {m.user.firstName && m.user.lastName
                            ? `${m.user.firstName} ${m.user.lastName}`
                            : m.user.name ?? "—"}
                        </div>
                        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{m.user.email}</div>
                      </div>
                      {gpa !== undefined && gpa !== null && (
                        <div className="text-sm font-bold"
                          style={{ color: gpa >= 14 ? "var(--success)" : gpa >= 10 ? "var(--warning)" : "var(--error)" }}>
                          {gpa.toFixed(1)}
                        </div>
                      )}
                      <div className="text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                        {new Date(m.joinedAt).toLocaleDateString("fr-FR")}
                      </div>
                      <button onClick={() => handleRemoveMember(m.id)}
                        className="p-1.5 rounded-lg hover:opacity-70" style={{ color: "var(--error)" }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

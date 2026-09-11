import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Users, BookOpen, FolderOpen, TrendingUp, AlertTriangle, Clock, Inbox } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

type AdminStats = {
  totalUsers: number
  totalModules: number
  totalPromos: number
  activeEnrollments: number
  lowSeriousness: number
  pendingReviews: number
}

type RecentSubmission = {
  id: string
  status: string
  score: number | null
  submittedAt: string
  user: { name: string | null; firstName: string | null }
  module: { code: string; title: string }
}

export default async function AdminPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { stats: AdminStats; recentSubmissions: RecentSubmission[] }
  const { totalUsers, totalModules, totalPromos, activeEnrollments, lowSeriousness, pendingReviews } = data.stats
  const recentSubmissions = data.recentSubmissions

  const stats = [
    { label: "Apprenants", value: totalUsers, icon: Users, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
    { label: "Modules", value: totalModules, icon: BookOpen, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
    { label: "Promos actives", value: totalPromos, icon: FolderOpen, color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    { label: "Inscriptions actives", value: activeEnrollments, icon: TrendingUp, color: "#EC4899", bg: "rgba(236,72,153,0.1)" },
  ]

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1">Vue d&apos;ensemble</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
                {s.label}
              </div>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: s.bg }}>
                <s.icon className="w-4 h-4" style={{ color: s.color }} />
              </div>
            </div>
            <div className="text-3xl font-bold">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Alertes */}
      {(lowSeriousness > 0 || pendingReviews > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {lowSeriousness > 0 && (
            <div className="border rounded-xl px-5 py-4 flex items-center gap-3"
              style={{ background: "rgba(239,68,68,0.05)", borderColor: "rgba(239,68,68,0.2)" }}>
              <AlertTriangle className="w-5 h-5 flex-shrink-0" style={{ color: "var(--error)" }} />
              <div>
                <div className="text-sm font-medium" style={{ color: "var(--error)" }}>
                  {lowSeriousness} apprenant{lowSeriousness > 1 ? "s" : ""} avec score sérieux &lt; 60
                </div>
                <Link href="/admin/users?filter=low_seriousness" className="text-xs hover:underline" style={{ color: "var(--foreground-muted)" }}>
                  Voir la liste →
                </Link>
              </div>
            </div>
          )}
          {pendingReviews > 0 && (
            <div className="border rounded-xl px-5 py-4 flex items-center gap-3"
              style={{ background: "rgba(245,158,11,0.05)", borderColor: "rgba(245,158,11,0.2)" }}>
              <Clock className="w-5 h-5 flex-shrink-0" style={{ color: "var(--warning)" }} />
              <div>
                <div className="text-sm font-medium" style={{ color: "var(--warning)" }}>
                  {pendingReviews} revue{pendingReviews > 1 ? "s" : ""} planifiée{pendingReviews > 1 ? "s" : ""}
                </div>
                <Link href="/reviewer" className="text-xs hover:underline" style={{ color: "var(--foreground-muted)" }}>
                  Voir le planning →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Soumissions récentes */}
      <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="px-4 md:px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
          <div className="text-sm font-semibold">Soumissions récentes</div>
        </div>
        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {recentSubmissions.length === 0 ? (
            <div className="px-4 md:px-6 py-6">
              <EmptyState
                title="Aucune soumission"
                description="Les dernières soumissions des apprenants apparaîtront ici."
                icon={<Inbox className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
              />
            </div>
          ) : (
            recentSubmissions.map((sub) => (
              <div key={sub.id} className="flex items-center gap-4 px-4 md:px-6 py-3">
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{
                    background:
                      sub.status === "PASSED" ? "var(--success)"
                        : sub.status === "FAILED" ? "var(--error)"
                        : sub.status === "CORRECTING" ? "var(--warning)"
                        : "var(--foreground-muted)",
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {sub.user.firstName ?? sub.user.name ?? "Apprenant"}
                  </div>
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                    {sub.module.code} — {sub.module.title}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div
                    className="text-xs px-2 py-0.5 rounded-full inline-block"
                    style={{
                      background:
                        sub.status === "PASSED" ? "rgba(16,185,129,0.1)"
                          : sub.status === "FAILED" ? "rgba(239,68,68,0.1)"
                          : sub.status === "CORRECTING" ? "rgba(245,158,11,0.1)"
                          : "var(--surface-2)",
                      color:
                        sub.status === "PASSED" ? "var(--success)"
                          : sub.status === "FAILED" ? "var(--error)"
                          : sub.status === "CORRECTING" ? "var(--warning)"
                          : "var(--foreground-muted)",
                    }}
                  >
                    {sub.status === "PASSED" ? "Validé"
                      : sub.status === "FAILED" ? "Échoué"
                      : sub.status === "CORRECTING" ? "En correction"
                      : "En attente"}
                  </div>
                  {sub.score !== null && (
                    <div className="text-xs mt-0.5 font-bold"
                      style={{ color: sub.score >= 10 ? "var(--success)" : "var(--error)" }}>
                      {sub.score}/20
                    </div>
                  )}
                </div>
                <div className="text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                  {new Date(sub.submittedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

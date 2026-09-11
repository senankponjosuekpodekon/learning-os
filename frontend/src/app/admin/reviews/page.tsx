import type { Metadata } from "next"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Calendar, CheckCircle, Clock, User } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

export const metadata: Metadata = {
  title: "Reviews admin",
  description: "Gestion des reviews planifiées pour les apprenants.",
}

type Review = {
  id: string
  status: string
  score: number | null
  scheduledAt: string | null
  learner: { id: string; name: string | null; firstName: string | null; email: string | null }
  module: { id: string; title: string; code: string }
}

export default async function AdminReviewsPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin/reviews", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { reviews: Review[] }
  const reviews = data.reviews

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Reviews</h1>

      {reviews.length === 0 ? (
        <EmptyState
          title="Aucune review planifiée"
          description="Les reviews planifiées pour les apprenants apparaîtront ici."
          icon={<Calendar className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
        />
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {reviews.map((r) => (
              <div key={r.id} className="px-4 md:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-sm">
                    <span className="truncate">{r.module.title}</span>{" "}
                    <span className="text-xs font-mono" style={{ color: "var(--foreground-muted)" }}>{r.module.code}</span>
                  </div>
                  <div className="text-xs mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: "var(--foreground-muted)" }}>
                    <span className="flex items-center gap-1"><User className="w-3 h-3" />
                      {r.learner.firstName ? `${r.learner.firstName} ${r.learner.name ?? ""}` : r.learner.name ?? r.learner.email}
                    </span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />
                      {r.scheduledAt
                        ? new Date(r.scheduledAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })
                        : "Non planifiée"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {r.score !== null && r.score !== undefined && (
                    <div className="text-sm font-bold" style={{ color: r.score >= 14 ? "var(--success)" : "var(--warning)" }}>
                      {r.score.toFixed(1)}/20
                    </div>
                  )}
                  <div className="text-xs px-2 py-1 rounded-full border" style={{ borderColor: "var(--border)" }}>
                    {r.status === "SCHEDULED" ? (
                      <span className="flex items-center gap-1" style={{ color: "var(--primary)" }}><Clock className="w-3 h-3" /> Planifiée</span>
                    ) : r.status === "COMPLETED" ? (
                      <span className="flex items-center gap-1" style={{ color: "var(--success)" }}><CheckCircle className="w-3 h-3" /> Faite</span>
                    ) : (
                      <span>{r.status}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

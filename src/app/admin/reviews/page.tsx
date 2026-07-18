import { db } from "@/lib/db"
import { Calendar, CheckCircle, Clock, User } from "lucide-react"

export default async function AdminReviewsPage() {
  const reviews = await db.review.findMany({
    include: {
      learner: { select: { id: true, name: true, firstName: true, email: true } },
      reviewer: { select: { id: true, name: true, firstName: true } },
      module: { select: { id: true, title: true, code: true } },
    },
    orderBy: { scheduledAt: "asc" },
  })

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Reviews</h1>

      {reviews.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium mb-1">Aucune review planifiée</div>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Les reviews planifiées apparaissent ici.
          </div>
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {reviews.map((r) => (
              <div key={r.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">
                    {r.module.title} <span className="text-xs font-mono" style={{ color: "var(--foreground-muted)" }}>{r.module.code}</span>
                  </div>
                  <div className="text-xs mt-0.5 flex items-center gap-3" style={{ color: "var(--foreground-muted)" }}>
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

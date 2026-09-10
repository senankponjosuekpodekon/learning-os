import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Calendar, CheckCircle, Clock, Play } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Review = {
  id: string
  type: string
  status: string
  score: number | null
  scheduledAt: string | null
  module: { id: string; title: string; code: string }
}

export default async function ReviewsPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/dashboard/reviews`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { reviews: Review[] }
  const reviews = data.reviews

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Mes reviews</h1>

      {reviews.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium mb-1">Aucune review</div>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Les reviews planifiées apparaissent ici.</div>
        </div>
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {reviews.map((r) => (
              <div key={r.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{r.module.title}</div>
                  <div className="text-xs mt-0.5 flex items-center gap-3" style={{ color: "var(--foreground-muted)" }}>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {r.scheduledAt ? new Date(r.scheduledAt).toLocaleString("fr-FR", { dateStyle: "short" }) : "—"}</span>
                    <span>{r.type === "AI_REVIEW" ? "Review IA" : "Review humaine"}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  {r.score !== null && r.score !== undefined && (
                    <div className="text-sm font-bold" style={{ color: r.score >= 10 ? "var(--success)" : "var(--error)" }}>
                      {r.score.toFixed(1)}/20
                    </div>
                  )}
                  <div className="text-xs px-2 py-1 rounded-full border" style={{ borderColor: "var(--border)" }}>
                    {r.status === "COMPLETED" ? (
                      <span className="flex items-center gap-1" style={{ color: "var(--success)" }}><CheckCircle className="w-3 h-3" /> Terminée</span>
                    ) : r.type === "AI_REVIEW" ? (
                      <Link href={`/dashboard/reviews/${r.id}`} className="flex items-center gap-1" style={{ color: "var(--primary)" }}><Play className="w-3 h-3" /> Passer</Link>
                    ) : (
                      <span className="flex items-center gap-1" style={{ color: "var(--primary)" }}><Clock className="w-3 h-3" /> Planifiée</span>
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

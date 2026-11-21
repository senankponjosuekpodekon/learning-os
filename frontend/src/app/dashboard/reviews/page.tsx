import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations, getLocale } from "next-intl/server"
import Link from "next/link"
import { Calendar, Clock, CheckCircle, Play } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

type Review = {
  id: string
  type: string
  status: string
  score: number | null
  scheduledAt: string | null
  module: { id: string; title: string; code: string }
}

export default async function ReviewsPage() {
  const t = await getTranslations("reviews")
  const locale = await getLocale()
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/dashboard/reviews", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { reviews: Review[] }
  const reviews = data.reviews

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{t("title")}</h1>

      {reviews.length === 0 ? (
        <EmptyState
          title={t("empty_title")}
          description={t("empty_description")}
          icon={<Calendar className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
        />
      ) : (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {reviews.map((r) => (
              <div key={r.id} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{r.module.title}</div>
                  <div className="text-xs mt-0.5 flex items-center gap-3" style={{ color: "var(--foreground-muted)" }}>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {r.scheduledAt ? new Date(r.scheduledAt).toLocaleString(locale, { dateStyle: "short" }) : "—"}</span>
                    <span>{r.type === "AI_REVIEW" ? t("ai_review") : t("human_review")}</span>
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
                      <span className="flex items-center gap-1" style={{ color: "var(--success)" }}><CheckCircle className="w-3 h-3" /> {t("completed")}</span>
                    ) : r.type === "AI_REVIEW" ? (
                      <Link href={`/dashboard/reviews/${r.id}`} className="flex items-center gap-1" style={{ color: "var(--primary)" }}><Play className="w-3 h-3" /> {t("start")}</Link>
                    ) : (
                      <span className="flex items-center gap-1" style={{ color: "var(--primary)" }}><Clock className="w-3 h-3" /> {t("scheduled")}</span>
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

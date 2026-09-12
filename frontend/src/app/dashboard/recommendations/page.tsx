import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Sparkles } from "lucide-react"

export async function generateMetadata() {
  const t = await getTranslations("recommendations")
  return { title: t("metadata_title") }
}

type RecommendationData = {
  track: string
  completedCount: number
  inProgress: string[]
  failed: string[]
  recommendation: string
}

export default async function RecommendationsPage() {
  const t = await getTranslations("recommendations")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/recommendations", token)

  if (!res.ok) {
    return (
      <main className="p-4 md:p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {t("empty")}
        </p>
      </main>
    )
  }

  const data = (await res.json()) as RecommendationData

  return (
    <main className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-2 flex items-center gap-2">
        <Sparkles className="w-6 h-6" style={{ color: "var(--accent)" }} />
        {t("title")}
      </h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {t("track", { track: data.track, count: data.completedCount })}
      </p>

      <div className="rounded-2xl p-6 mb-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <h2 className="font-semibold mb-3">{t("advice_title")}</h2>
        <p className="leading-relaxed whitespace-pre-line">{data.recommendation}</p>
      </div>

      {data.inProgress.length > 0 && (
        <div className="rounded-2xl p-5 mb-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="font-semibold mb-2">{t("in_progress")}</h3>
          <ul className="list-disc list-inside text-sm" style={{ color: "var(--foreground-muted)" }}>
            {data.inProgress.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      )}

      {data.failed.length > 0 && (
        <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="font-semibold mb-2">{t("to_review")}</h3>
          <ul className="list-disc list-inside text-sm" style={{ color: "var(--foreground-muted)" }}>
            {data.failed.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      )}
    </main>
  )
}

import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("scores")
  return { title: t("metadata_title") }
}

type ScoreData = {
  track: { name: string; slug: string; minGpaForStage: number; minGpaForCert: number }
  gpa: { currentGpa: number; totalModules: number; passedModules: number; failedModules: number } | null
  seriousnessScore: {
    total: number
    regularityScore: number
    punctualityScore: number
    qualityScore: number
    participationScore: number
    presenceScore: number
    deadlineScore: number
    consistencyScore: number
    engagementScore: number
  } | null
  progress: { module: { code: string; title: string }; status: string; lastScore: number | null; bestScore: number | null }[]
  submissions: { module: { code: string; title: string }; status: string; score: number | null; submittedAt: string }[]
}

export default async function ScoresPage() {
  const t = await getTranslations("scores")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/dashboard/scores", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as ScoreData

  return (
    <main className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
        {t("track_info", { track: data.track.name, minGpaForStage: data.track.minGpaForStage, minGpaForCert: data.track.minGpaForCert })}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <div className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>{t("gpa")}</div>
          <div className="text-4xl font-extrabold" style={{ color: "var(--primary)" }}>
            {t("gpa_score", { value: data.gpa?.currentGpa?.toFixed(1) ?? "—" })}
          </div>
          <div className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("gpa_details", { passed: data.gpa?.passedModules ?? 0, failed: data.gpa?.failedModules ?? 0, total: data.gpa?.totalModules ?? 0 })}
          </div>
        </div>

        <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <div className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>{t("seriousness")}</div>
          <div className="text-4xl font-extrabold" style={{ color: "var(--primary)" }}>
            {t("seriousness_score", { value: data.seriousnessScore?.total ?? "—" })}
          </div>
          <div className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("seriousness_details", { regularity: data.seriousnessScore?.regularityScore ?? 0, punctuality: data.seriousnessScore?.punctualityScore ?? 0, quality: data.seriousnessScore?.qualityScore ?? 0 })}
          </div>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-4">{t("detail_title")}</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {data.seriousnessScore && [
            { label: t("participation"), value: data.seriousnessScore.participationScore },
            { label: t("presence"), value: data.seriousnessScore.presenceScore },
            { label: t("deadlines"), value: data.seriousnessScore.deadlineScore },
            { label: t("consistency"), value: data.seriousnessScore.consistencyScore },
            { label: t("engagement"), value: data.seriousnessScore.engagementScore },
          ].map((item) => (
            <div key={item.label} className="rounded-xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <div className="text-xs mb-1" style={{ color: "var(--foreground-muted)" }}>{item.label}</div>
              <div className="text-xl font-bold">{item.value}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-4">{t("history")}</h2>
        <div className="space-y-3">
          {data.submissions.length === 0 && <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("no_submission")}</p>}
          {data.submissions.map((s) => (
            <div key={s.module.code + s.submittedAt} className="rounded-xl p-4 flex justify-between items-center" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <div>
                <div className="font-medium">{s.module.title}</div>
                <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{s.module.code} · {t("date_format", { date: new Date(s.submittedAt).toLocaleDateString() })}</div>
              </div>
              <div className="text-right">
                <div className="font-bold">{s.score ?? "—"}/20</div>
                <div className="text-xs" style={{ color: s.status === "PASSED" ? "var(--success)" : "var(--error)" }}>{s.status}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

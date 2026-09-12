import { API_URL } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export const metadata = { title: "GPA & Sérieux — Learning OS" }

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
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${API_URL}/api/dashboard/scores`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as ScoreData

  return (
    <main className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">GPA & Score de sérieux</h1>
      <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
        Parcours : <strong>{data.track.name}</strong> — GPA stage : {data.track.minGpaForStage} — GPA certificat : {data.track.minGpaForCert}
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <div className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>GPA</div>
          <div className="text-4xl font-extrabold" style={{ color: "var(--primary)" }}>
            {data.gpa?.currentGpa?.toFixed(1) ?? "—"}/20
          </div>
          <div className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>
            {data.gpa?.passedModules ?? 0} validés · {data.gpa?.failedModules ?? 0} échoués · {data.gpa?.totalModules ?? 0} modules
          </div>
        </div>

        <div className="rounded-2xl p-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <div className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>Sérieux</div>
          <div className="text-4xl font-extrabold" style={{ color: "var(--primary)" }}>
            {data.seriousnessScore?.total ?? "—"}/100
          </div>
          <div className="mt-4 text-sm" style={{ color: "var(--foreground-muted)" }}>
            Régularité {data.seriousnessScore?.regularityScore ?? 0} · Ponctualité {data.seriousnessScore?.punctualityScore ?? 0} · Qualité {data.seriousnessScore?.qualityScore ?? 0}
          </div>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-4">Détail sérieux</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {data.seriousnessScore && [
            { label: "Participation", value: data.seriousnessScore.participationScore },
            { label: "Présence", value: data.seriousnessScore.presenceScore },
            { label: "Deadlines", value: data.seriousnessScore.deadlineScore },
            { label: "Cohérence", value: data.seriousnessScore.consistencyScore },
            { label: "Engagement", value: data.seriousnessScore.engagementScore },
          ].map((item) => (
            <div key={item.label} className="rounded-xl p-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <div className="text-xs mb-1" style={{ color: "var(--foreground-muted)" }}>{item.label}</div>
              <div className="text-xl font-bold">{item.value}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-4">Historique</h2>
        <div className="space-y-3">
          {data.submissions.length === 0 && <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>Aucune soumission encore.</p>}
          {data.submissions.map((s) => (
            <div key={s.module.code + s.submittedAt} className="rounded-xl p-4 flex justify-between items-center" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <div>
                <div className="font-medium">{s.module.title}</div>
                <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{s.module.code} · {new Date(s.submittedAt).toLocaleDateString()}</div>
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

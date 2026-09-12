import { API_URL } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Sparkles } from "lucide-react"

export const metadata = { title: "Recommandations IA — Learning OS" }

type RecommendationData = {
  track: string
  completedCount: number
  inProgress: string[]
  failed: string[]
  recommendation: string
}

export default async function RecommendationsPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${API_URL}/api/recommendations`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })

  if (!res.ok) {
    return (
      <main className="p-4 md:p-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Recommandations IA</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          Aucune recommandation disponible pour le moment (pas d&apos;inscription active).
        </p>
      </main>
    )
  }

  const data = (await res.json()) as RecommendationData

  return (
    <main className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-2 flex items-center gap-2">
        <Sparkles className="w-6 h-6" style={{ color: "var(--accent)" }} />
        Recommandations IA
      </h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        Parcours : <strong>{data.track}</strong> · {data.completedCount} modules validés
      </p>

      <div className="rounded-2xl p-6 mb-6" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <h2 className="font-semibold mb-3">Conseils du tuteur IA</h2>
        <p className="leading-relaxed whitespace-pre-line">{data.recommendation}</p>
      </div>

      {data.inProgress.length > 0 && (
        <div className="rounded-2xl p-5 mb-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="font-semibold mb-2">Modules en cours</h3>
          <ul className="list-disc list-inside text-sm" style={{ color: "var(--foreground-muted)" }}>
            {data.inProgress.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      )}

      {data.failed.length > 0 && (
        <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h3 className="font-semibold mb-2">Modules à retravailler</h3>
          <ul className="list-disc list-inside text-sm" style={{ color: "var(--foreground-muted)" }}>
            {data.failed.map((m) => <li key={m}>{m}</li>)}
          </ul>
        </div>
      )}
    </main>
  )
}

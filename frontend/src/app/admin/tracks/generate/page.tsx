import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import GenerateTrackClient from "./_components/GenerateTrackClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Domain = { id: string; name: string }

export default async function GenerateTrackPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/catalog/domains`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { domains: Domain[] }

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full w-fit mb-4"
          style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
          🤖 IA — Génération de parcours
        </div>
        <h1 className="text-2xl font-bold mb-2">Générer un track avec l&apos;IA</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          L&apos;IA génère un parcours complet avec niveaux, modules, exercices et compétences.
          Le track est sauvegardé en brouillon pour révision avant publication.
        </p>
      </div>
      <GenerateTrackClient domains={data.domains} />
    </div>
  )
}

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import GenerateModuleClient from "./GenerateModuleClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Level = { id: string; name: string; order: number; track: { name: string; domain: { name: string } } }

export default async function GenerateModulePage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/admin/levels`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { levels: Level[] }

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full w-fit mb-4"
          style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
          🤖 Ollama — IA locale
        </div>
        <h1 className="text-2xl font-bold mb-2">Générer un module avec l&apos;IA</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          Le modèle <strong>qwen2.5-coder:7b</strong> génère un module complet (titre, description,
          3 exercices, compétences) en JSON structuré. Le module est sauvegardé en brouillon — tu peux
          l&apos;éditer avant de le publier.
        </p>
      </div>
      <GenerateModuleClient levels={data.levels} />
    </div>
  )
}

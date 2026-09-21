import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import GenerateModuleClient from "./GenerateModuleClient"

export default async function GenerateModulePage() {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const levels = await db.level.findMany({
    include: { track: { include: { domain: true } } },
    orderBy: [{ track: { domain: { name: "asc" } } }, { order: "asc" }],
  })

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
      <GenerateModuleClient levels={JSON.parse(JSON.stringify(levels))} />
    </div>
  )
}

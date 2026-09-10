import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import GenerateTrackClient from "./_components/GenerateTrackClient"

export default async function GenerateTrackPage() {
  const session = await auth()
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
    redirect("/dashboard")
  }

  const domains = await db.domain.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  })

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
      <GenerateTrackClient domains={JSON.parse(JSON.stringify(domains))} />
    </div>
  )
}

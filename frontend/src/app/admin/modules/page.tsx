import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Plus, CheckCircle2, Clock, Edit3 } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Module = {
  id: string
  code: string
  title: string
  durationDays: number
  gpaWeight: number
  level: string
  isPublished: boolean
  levelRef: { track: { domain: { name: string } } }
  _count: { exercises: number; submissions: number }
}

export default async function AdminModulesPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/admin/modules`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { modules: Module[] }
  const modules = data.modules

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">Modules</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {modules.length} module{modules.length > 1 ? "s" : ""} au total
          </p>
        </div>
        <Link
          href="/admin/modules/generate"
          className="flex items-center gap-2 text-white text-sm font-medium px-4 py-2.5 rounded-xl"
          style={{ background: "var(--primary)" }}
        >
          <Plus className="w-4 h-4" /> Nouveau module
        </Link>
      </div>

      <div className="overflow-x-auto"><div className="border rounded-2xl overflow-hidden min-w-[640px]" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="px-4 py-3 border-b grid grid-cols-12 gap-4 text-xs font-medium uppercase tracking-wider"
          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
          <div className="col-span-1">#</div>
          <div className="col-span-4">Module</div>
          <div className="col-span-2">Domaine</div>
          <div className="col-span-1 text-center">Exercices</div>
          <div className="col-span-1 text-center">Soumissions</div>
          <div className="col-span-1 text-center">Statut</div>
          <div className="col-span-2 text-right">Actions</div>
        </div>

        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {modules.map((mod) => (
            <div key={mod.id} className="grid grid-cols-12 gap-4 px-4 py-4 items-center hover:opacity-90 transition-opacity">
              <div className="col-span-1">
                <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                  {mod.code}
                </span>
              </div>
              <div className="col-span-4">
                <div className="font-medium text-sm">{mod.title}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  {mod.durationDays}j · Coef. {mod.gpaWeight} · {mod.level}
                </div>
              </div>
              <div className="col-span-2 text-xs" style={{ color: "var(--foreground-muted)" }}>
                {mod.levelRef.track.domain.name}
              </div>
              <div className="col-span-1 text-center">
                <span className="text-sm font-medium">{mod._count.exercises}</span>
              </div>
              <div className="col-span-1 text-center">
                <span className="text-sm font-medium">{mod._count.submissions}</span>
              </div>
              <div className="col-span-1 flex justify-center">
                {mod.isPublished ? (
                  <div className="flex items-center gap-1 text-xs" style={{ color: "var(--success)" }}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Publié
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-xs" style={{ color: "var(--foreground-muted)" }}>
                    <Clock className="w-3.5 h-3.5" /> Brouillon
                  </div>
                )}
              </div>
              <div className="col-span-2 flex items-center justify-end gap-2">
                <Link
                  href={`/admin/modules/${mod.id}`}
                  className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border transition-colors hover:opacity-80"
                  style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
                >
                  <Edit3 className="w-3 h-3" /> Éditer
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
      </div>
    </div>
  )
}

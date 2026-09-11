import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Plus, Users, Calendar, CheckCircle2, Clock, PlayCircle } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

const statusConfig = {
  UPCOMING: { label: "À venir", color: "var(--foreground-muted)", bg: "var(--surface-2)", icon: Clock },
  ACTIVE: { label: "Active", color: "var(--success)", bg: "rgba(16,185,129,0.1)", icon: PlayCircle },
  COMPLETED: { label: "Terminée", color: "var(--primary)", bg: "rgba(99,102,241,0.1)", icon: CheckCircle2 },
}

type Promo = {
  id: string
  name: string
  status: string
  maxSize: number
  startDate: string
  track: { name: string; domain: { name: string } }
  _count: { members: number; forumPosts: number }
}

export default async function AdminPromosPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/admin/promos`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { promos: Promo[] }
  const promos = data.promos

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">Promotions</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {promos.length} promo{promos.length > 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href="/admin/promos/new"
          className="flex items-center gap-2 text-white text-sm font-medium px-4 py-2.5 rounded-xl"
          style={{ background: "var(--primary)" }}
        >
          <Plus className="w-4 h-4" /> Nouvelle promo
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {promos.map((promo) => {
          const cfg = statusConfig[promo.status as keyof typeof statusConfig] ?? statusConfig.UPCOMING
          return (
            <Link
              key={promo.id}
              href={`/admin/promos/${promo.id}`}
              className="border rounded-2xl p-5 hover:opacity-90 transition-all block"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="flex items-start justify-between mb-3">
                <div
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium"
                  style={{ background: cfg.bg, color: cfg.color }}
                >
                  <cfg.icon className="w-3 h-3" />
                  {cfg.label}
                </div>
                <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {new Date(promo.startDate).toLocaleDateString("fr-FR", { month: "short", year: "numeric" })}
                </div>
              </div>

              <h3 className="font-semibold mb-1">{promo.name}</h3>
              <p className="text-xs mb-4" style={{ color: "var(--foreground-muted)" }}>
                {promo.track.domain.name} · {promo.track.name}
              </p>

              <div className="flex items-center gap-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  {promo._count.members}/{promo.maxSize} membres
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {promo._count.forumPosts} posts forum
                </div>
              </div>

              {/* Jauge remplissage */}
              <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min((promo._count.members / promo.maxSize) * 100, 100)}%`,
                    background: promo._count.members >= promo.maxSize ? "var(--error)" : "var(--primary)",
                  }}
                />
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

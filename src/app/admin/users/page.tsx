import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Search } from "lucide-react"

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>
}) {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const { filter, q } = await searchParams

  const users = await db.user.findMany({
    where: {
      role: "LEARNER",
      ...(q ? { OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { firstName: { contains: q, mode: "insensitive" } },
      ]} : {}),
    },
    include: {
      enrollments: {
        where: { isActive: true },
        include: {
          track: true,
          gpa: true,
          seriousnessScore: true,
          _count: { select: { moduleProgresses: true } },
        },
        take: 1,
      },
      _count: { select: { submissions: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  })

  const filtered = filter === "low_seriousness"
    ? users.filter((u) => (u.enrollments[0]?.seriousnessScore?.total ?? 100) < 60)
    : users

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">Apprenants</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {filtered.length} apprenant{filtered.length > 1 ? "s" : ""}
            {filter === "low_seriousness" && " · Filtre : sérieux < 60"}
          </p>
        </div>

        {/* Barre de recherche */}
        <form method="GET" className="flex items-center gap-2 border rounded-xl px-3 py-2" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Search className="w-4 h-4" style={{ color: "var(--foreground-muted)" }} />
          <input
            name="q"
            defaultValue={q}
            placeholder="Rechercher..."
            className="bg-transparent text-sm outline-none w-48"
            style={{ color: "var(--foreground)" }}
          />
        </form>
      </div>

      <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="px-6 py-3 border-b grid grid-cols-12 gap-4 text-xs font-medium uppercase tracking-wider"
          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
          <div className="col-span-3">Apprenant</div>
          <div className="col-span-3">Parcours</div>
          <div className="col-span-1 text-center">GPA</div>
          <div className="col-span-2 text-center">Sérieux</div>
          <div className="col-span-1 text-center">Soumissions</div>
          <div className="col-span-2 text-right">Actions</div>
        </div>

        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {filtered.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm" style={{ color: "var(--foreground-muted)" }}>
              Aucun apprenant trouvé.
            </div>
          ) : (
            filtered.map((user) => {
              const enrollment = user.enrollments[0]
              const gpa = enrollment?.gpa?.value
              const seriousness = enrollment?.seriousnessScore?.total
              const isAlert = seriousness !== undefined && seriousness !== null && seriousness < 60

              return (
                <div
                  key={user.id}
                  className="grid grid-cols-12 gap-4 px-6 py-4 items-center"
                  style={{ background: isAlert ? "rgba(239,68,68,0.03)" : "transparent" }}
                >
                  <div className="col-span-3">
                    <div className="font-medium text-sm">
                      {user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.name ?? "—"}
                    </div>
                    <div className="text-xs mt-0.5 truncate" style={{ color: "var(--foreground-muted)" }}>{user.email}</div>
                  </div>
                  <div className="col-span-3 text-xs" style={{ color: "var(--foreground-muted)" }}>
                    {enrollment?.track.name ?? <span className="italic">Pas inscrit</span>}
                  </div>
                  <div className="col-span-1 text-center">
                    {gpa !== undefined && gpa !== null ? (
                      <span className="text-sm font-bold"
                        style={{ color: gpa >= 14 ? "var(--success)" : gpa >= 10 ? "var(--warning)" : "var(--error)" }}>
                        {gpa.toFixed(1)}
                      </span>
                    ) : <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>N/A</span>}
                  </div>
                  <div className="col-span-2 flex justify-center">
                    {seriousness !== undefined && seriousness !== null ? (
                      <div className="flex items-center gap-2 w-full max-w-24">
                        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                          <div className="h-full rounded-full" style={{
                            width: `${seriousness}%`,
                            background: seriousness >= 80 ? "var(--success)" : seriousness >= 60 ? "var(--warning)" : "var(--error)",
                          }} />
                        </div>
                        <span className="text-xs font-medium w-8 text-right"
                          style={{ color: seriousness >= 80 ? "var(--success)" : seriousness >= 60 ? "var(--warning)" : "var(--error)" }}>
                          {seriousness}
                        </span>
                      </div>
                    ) : <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>N/A</span>}
                  </div>
                  <div className="col-span-1 text-center text-sm font-medium">
                    {user._count.submissions}
                  </div>
                  <div className="col-span-2 flex justify-end">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="text-xs px-3 py-1.5 rounded-lg border hover:opacity-80"
                      style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
                    >
                      Voir profil
                    </Link>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

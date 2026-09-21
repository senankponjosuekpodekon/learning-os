import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import { Search } from "lucide-react"
import UsersClient from "./UsersClient"

export const metadata = { title: "Utilisateurs — Admin" }

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const session = await auth()
  if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
    redirect("/auth/login")
  }

  const { q } = await searchParams

  const [users, companies] = await Promise.all([
    db.user.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { firstName: { contains: q, mode: "insensitive" } },
              { lastName: { contains: q, mode: "insensitive" } },
            ],
          }
        : {},
      include: {
        enrollments: {
          where: { isActive: true },
          include: { track: true, gpa: true, seriousnessScore: true },
          take: 1,
        },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    db.company.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ])

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">Utilisateurs</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Gérer les rôles, statuts et accès
          </p>
        </div>

        <form method="GET" className="flex items-center gap-2 border rounded-xl px-3 py-2"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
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

      <UsersClient users={JSON.parse(JSON.stringify(users))} companies={JSON.parse(JSON.stringify(companies))} currentUserId={session.user.id} />
    </div>
  )
}

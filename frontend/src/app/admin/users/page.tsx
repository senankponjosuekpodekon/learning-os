import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Search } from "lucide-react"
import UsersClient, { type Company, type User } from "./UsersClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export const metadata = { title: "Utilisateurs — Admin" }

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const { q } = await searchParams

  const res = await fetch(`${apiUrl}/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { users: User[]; companies: Company[] }
  const me = await fetch(`${apiUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).then((r) => r.json() as Promise<{ user: { id: string } }>)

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

      <UsersClient users={data.users} companies={data.companies} currentUserId={me.user.id} />
    </div>
  )
}

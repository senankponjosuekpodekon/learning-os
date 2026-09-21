import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { Search } from "lucide-react"
import UsersClient, { type Company, type User } from "./UsersClient"

export const metadata = { title: "Utilisateurs — Admin" }

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const t = await getTranslations("admin_users")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const { q } = await searchParams

  const res = await apiFetchServer(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`, token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { users: User[]; companies: Company[] }
  const me = await apiFetchServer("/api/auth/me", token)
    .then((r) => r.json() as Promise<{ user: { id: string } }>)

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">{t("title")}</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>

        <form method="GET" className="flex items-center gap-2 border rounded-xl px-3 py-2"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Search className="w-4 h-4" style={{ color: "var(--foreground-muted)" }} />
          <input
            name="q"
            defaultValue={q}
            placeholder={t("search_placeholder")}
            className="bg-transparent text-sm outline-none w-48"
            style={{ color: "var(--foreground)" }}
          />
        </form>
      </div>

      <UsersClient users={data.users} companies={data.companies} currentUserId={me.user.id} />
    </div>
  )
}

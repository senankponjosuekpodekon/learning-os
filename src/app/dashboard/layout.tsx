import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import SidebarNav from "./SidebarNav"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const user = session.user
  const initials = user.name
    ? user.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  return (
    <div className="min-h-screen flex" style={{ background: "var(--background)" }}>
      {/* Sidebar */}
      <aside
        className="w-60 flex flex-col border-r fixed h-full z-40"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-5 border-b" style={{ borderColor: "var(--border)" }}>
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-xs">L</span>
            </div>
            <span className="font-bold text-sm">Learning OS</span>
          </Link>
        </div>

        {/* Nav client avec état actif */}
        <SidebarNav initials={initials} name={user.name} email={user.email} />
      </aside>

      {/* Content */}
      <main className="flex-1 ml-60 min-h-screen">
        {children}
      </main>
    </div>
  )
}

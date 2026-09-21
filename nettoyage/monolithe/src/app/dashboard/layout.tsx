import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import SidebarNav from "./SidebarNav"
import MobileSidebarToggle from "./MobileSidebarToggle"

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
      {/* Sidebar desktop — cachée sur mobile */}
      <aside
        className="hidden lg:flex w-60 flex-col border-r fixed h-full z-40"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="h-16 flex items-center px-5 border-b" style={{ borderColor: "var(--border)" }}>
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-xs">L</span>
            </div>
            <span className="font-bold text-sm">Learning OS</span>
          </Link>
        </div>
        <SidebarNav initials={initials} name={user.name} email={user.email} />
      </aside>

      {/* Mobile sidebar toggle + drawer */}
      <MobileSidebarToggle initials={initials} name={user.name} email={user.email} />

      {/* Content — ml-60 seulement sur desktop */}
      <main className="flex-1 lg:ml-60 min-h-screen">
        {/* Topbar mobile */}
        <div className="lg:hidden h-14 border-b flex items-center px-4 gap-3 sticky top-0 z-30"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="w-6 h-6" /> {/* spacer pour le hamburger (géré par MobileSidebarToggle) */}
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-xs">L</span>
            </div>
            <span className="font-bold text-sm">Learning OS</span>
          </Link>
        </div>
        {children}
      </main>
    </div>
  )
}

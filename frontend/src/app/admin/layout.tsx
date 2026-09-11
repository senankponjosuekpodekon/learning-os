import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { ShieldCheck } from "lucide-react"
import AdminSidebarNav from "./AdminSidebarNav"
import AdminMobileNav from "./AdminMobileNav"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")
  const data = (await res.json()) as { user?: { role?: string } }
  if (data.user?.role !== "ADMIN" && data.user?.role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--background)" }}>
      {/* Sidebar desktop — cachée sur mobile */}
      <aside
        className="hidden lg:flex w-56 flex-col border-r fixed h-full z-40"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="h-14 flex items-center gap-2 px-4 border-b" style={{ borderColor: "var(--border)" }}>
          <ShieldCheck className="w-4 h-4" style={{ color: "var(--primary)" }} />
          <span className="font-bold text-sm">Admin Panel</span>
        </div>
        <AdminSidebarNav />
      </aside>

      {/* Drawer mobile */}
      <AdminMobileNav />

      <main className="flex-1 lg:ml-56 min-h-screen">
        {/* Topbar mobile admin */}
        <div className="lg:hidden h-14 border-b flex items-center px-4 gap-3 sticky top-0 z-30"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="w-6 h-6" />
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: "var(--primary)" }} />
            <span className="font-bold text-sm">Admin Panel</span>
          </div>
        </div>
        {children}
      </main>
    </div>
  )
}

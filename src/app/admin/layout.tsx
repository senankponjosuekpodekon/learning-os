import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import {
  LayoutDashboard,
  BookOpen,
  Users,
  FolderOpen,
  BarChart2,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react"

const navItems = [
  { href: "/admin", icon: LayoutDashboard, label: "Vue d'ensemble" },
  { href: "/admin/users", icon: Users, label: "Apprenants" },
  { href: "/admin/modules", icon: BookOpen, label: "Modules" },
  { href: "/admin/modules/generate", icon: Sparkles, label: "Générer avec IA" },
  { href: "/admin/promos", icon: FolderOpen, label: "Promos" },
  { href: "/admin/stats", icon: BarChart2, label: "Statistiques" },
  { href: "/admin/settings", icon: Settings, label: "Paramètres" },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session) redirect("/auth/login")
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--background)" }}>
      <aside
        className="w-56 flex flex-col border-r fixed h-full z-40"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="h-14 flex items-center gap-2 px-4 border-b" style={{ borderColor: "var(--border)" }}>
          <ShieldCheck className="w-4 h-4" style={{ color: "var(--primary)" }} />
          <span className="font-bold text-sm">Admin Panel</span>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors hover:opacity-100"
              style={{ color: "var(--foreground-muted)" }}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-3 border-t" style={{ borderColor: "var(--border)" }}>
          <Link href="/dashboard" className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg hover:opacity-80" style={{ color: "var(--foreground-muted)" }}>
            ← Retour dashboard
          </Link>
        </div>
      </aside>

      <main className="flex-1 ml-56 min-h-screen">{children}</main>
    </div>
  )
}

"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, BookOpen, Users, FolderOpen, BarChart2, Settings, Sparkles, ArrowLeft, ClipboardList, LifeBuoy, Globe, Route, TrendingUp, Building, MessageSquare } from "lucide-react"

const navItems = [
  { href: "/admin", icon: LayoutDashboard, label: "Vue d'ensemble", exact: true },
  { href: "/admin/users", icon: Users, label: "Apprenants", exact: false },
  { href: "/admin/domains", icon: Globe, label: "Domaines", exact: false },
  { href: "/admin/tracks", icon: Route, label: "Tracks", exact: false },
  { href: "/admin/tracks/generate", icon: Sparkles, label: "Générer track IA", exact: true },
  { href: "/admin/market-skills", icon: TrendingUp, label: "Marché skills", exact: false },
  { href: "/admin/modules", icon: BookOpen, label: "Modules", exact: false },
  { href: "/admin/modules/generate", icon: Sparkles, label: "Générer module IA", exact: true },
  { href: "/admin/promos", icon: FolderOpen, label: "Promos", exact: false },
  { href: "/admin/companies", icon: Building, label: "Entreprises", exact: false },
  { href: "/admin/forum", icon: MessageSquare, label: "Forum", exact: false },
  { href: "/reviewer", icon: ClipboardList, label: "Reviews", exact: false },
  { href: "/pedagogue", icon: LifeBuoy, label: "Support & Pédagogie", exact: false },
  { href: "/admin/stats", icon: BarChart2, label: "Statistiques", exact: false },
  { href: "/admin/settings", icon: Settings, label: "Paramètres", exact: false },
]

export default function AdminSidebarNav() {
  const pathname = usePathname()

  return (
    <>
      <nav className="flex-1 px-2 py-3 space-y-0.5">
        {navItems.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors"
              style={{
                background: active ? "rgba(99,102,241,0.12)" : "transparent",
                color: active ? "var(--primary)" : "var(--foreground-muted)",
                fontWeight: active ? 600 : 400,
              }}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="p-3 border-t" style={{ borderColor: "var(--border)" }}>
        <Link href="/dashboard" className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg hover:opacity-80"
          style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-3.5 h-3.5" /> Retour dashboard
        </Link>
      </div>
    </>
  )
}

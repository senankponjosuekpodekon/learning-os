"use client"

import { useTranslations } from "next-intl"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { FlaskConical, LayoutDashboard, BookOpen, Users, FolderOpen, Sparkles, ArrowLeft, ClipboardList, LifeBuoy, Globe, Route, TrendingUp, Building, MessageSquare, FileCheck, FileText, Inbox } from "lucide-react"

const navItems = [
  { href: "/admin", icon: LayoutDashboard, labelKey: "nav_overview", exact: true },
  { href: "/admin/users", icon: Users, labelKey: "nav_learners", exact: false },
  { href: "/admin/domains", icon: Globe, labelKey: "nav_domains", exact: false },
  { href: "/admin/tracks", icon: Route, labelKey: "nav_tracks", exact: false },
  { href: "/admin/tracks/generate", icon: Sparkles, labelKey: "nav_generate_track", exact: true },
  { href: "/admin/track-requests", icon: Inbox, labelKey: "nav_track_requests", exact: false },
  { href: "/admin/market-skills", icon: TrendingUp, labelKey: "nav_market_skills", exact: false },
  { href: "/admin/modules", icon: BookOpen, labelKey: "nav_modules", exact: false },
  { href: "/admin/projects", icon: FlaskConical, labelKey: "nav_projects", exact: false },
  { href: "/admin/modules/generate", icon: Sparkles, labelKey: "nav_generate_module", exact: true },
  { href: "/admin/promos", icon: FolderOpen, labelKey: "nav_promos", exact: false },
  { href: "/admin/companies", icon: Building, labelKey: "nav_companies", exact: false },
  { href: "/admin/forum", icon: MessageSquare, labelKey: "nav_forum", exact: false },
  { href: "/admin/reviews", icon: FileCheck, labelKey: "nav_reviews", exact: false },
  { href: "/admin/prompts", icon: FileText, labelKey: "nav_prompts", exact: false },
  { href: "/reviewer", icon: ClipboardList, labelKey: "nav_reviews", exact: false },
  { href: "/pedagogue", icon: LifeBuoy, labelKey: "nav_pedagogue", exact: false },
]

export default function AdminSidebarNav() {
  const t = useTranslations("admin")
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
              {t(item.labelKey)}
            </Link>
          )
        })}
      </nav>
      <div className="p-3 border-t" style={{ borderColor: "var(--border)" }}>
        <Link href="/dashboard" className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg hover:opacity-80"
          style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-3.5 h-3.5" /> {t("nav_back_to_dashboard")}
        </Link>
      </div>
    </>
  )
}

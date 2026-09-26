"use client"

import { useTranslations } from "next-intl"
import { useState, useEffect, useLayoutEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, X, LayoutDashboard, BookOpen, Users, FolderOpen, ShieldCheck, Sparkles, ArrowLeft, Globe, Route, TrendingUp, Building, MessageSquare, FileCheck, Inbox } from "lucide-react"

const navItems = [
  { href: "/admin", icon: LayoutDashboard, labelKey: "nav_overview" },
  { href: "/admin/users", icon: Users, labelKey: "nav_learners" },
  { href: "/admin/domains", icon: Globe, labelKey: "nav_domains" },
  { href: "/admin/tracks", icon: Route, labelKey: "nav_tracks" },
  { href: "/admin/tracks/generate", icon: Sparkles, labelKey: "nav_generate_track" },
  { href: "/admin/track-requests", icon: Inbox, labelKey: "nav_track_requests" },
  { href: "/admin/market-skills", icon: TrendingUp, labelKey: "nav_market_skills" },
  { href: "/admin/modules", icon: BookOpen, labelKey: "nav_modules" },
  { href: "/admin/modules/generate", icon: Sparkles, labelKey: "nav_generate_module" },
  { href: "/admin/promos", icon: FolderOpen, labelKey: "nav_promos" },
  { href: "/admin/companies", icon: Building, labelKey: "nav_companies" },
  { href: "/admin/forum", icon: MessageSquare, labelKey: "nav_forum" },
  { href: "/admin/reviews", icon: FileCheck, labelKey: "nav_reviews" },
]

export default function AdminMobileNav() {
  const t = useTranslations("admin")
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useLayoutEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [open])

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden fixed top-3.5 left-4 z-50 w-7 h-7 flex items-center justify-center rounded-lg"
        style={{ background: "var(--surface-2)", color: "var(--foreground)" }}
        aria-label={t("open_menu")}
      >
        <Menu className="w-4 h-4" />
      </button>

      {open && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
      )}

      <aside
        className="lg:hidden fixed top-0 left-0 h-full w-64 z-50 flex flex-col border-r transition-transform duration-300"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          transform: open ? "translateX(0)" : "translateX(-100%)",
        }}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" style={{ color: "var(--primary)" }} />
            <span className="font-bold text-sm">{t("panel_title")}</span>
          </div>
          <button onClick={() => setOpen(false)} className="w-7 h-7 flex items-center justify-center rounded-lg"
            style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href)
            return (
              <Link key={item.href} href={item.href}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors"
                style={{
                  background: active ? "rgba(99,102,241,0.12)" : "transparent",
                  color: active ? "var(--primary)" : "var(--foreground-muted)",
                  fontWeight: active ? 600 : 400,
                }}>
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
      </aside>
    </>
  )
}

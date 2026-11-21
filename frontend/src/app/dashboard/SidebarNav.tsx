"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  BookOpen,
  Users,
  LifeBuoy,
  LogOut,
  Bell,
  UserCircle,
  Trophy,
  Map,
  Briefcase,
  MessageSquare,
  BarChart3,
  Sparkles,
  GraduationCap,
} from "lucide-react"

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, labelKey: "dashboard", exact: true },
  { href: "/dashboard/track", icon: Map, labelKey: "my_track", exact: false },
  { href: "/dashboard/reviews", icon: BookOpen, labelKey: "reviews", exact: false },
  { href: "/dashboard/job-search", icon: Briefcase, labelKey: "job_search", exact: false },
  { href: "/dashboard/scores", icon: BarChart3, labelKey: "scores", exact: false },
  { href: "/dashboard/recommendations", icon: Sparkles, labelKey: "recommendations", exact: false },
  { href: "/dashboard/forum", icon: MessageSquare, labelKey: "forum", exact: false },
  { href: "/dashboard/internship", icon: GraduationCap, labelKey: "internship", exact: false },
  { href: "/dashboard/leaderboard", icon: Trophy, labelKey: "leaderboard", exact: false },
  { href: "/dashboard/promo", icon: Users, labelKey: "my_promo", exact: false },
  { href: "/dashboard/profile", icon: UserCircle, labelKey: "my_profile", exact: false },
  { href: "/dashboard/notifications", icon: Bell, labelKey: "notifications", exact: false },
  { href: "/dashboard/support", icon: LifeBuoy, labelKey: "support", exact: false },
]

export default function SidebarNav({
  initials,
  name,
  email,
}: {
  initials: string
  name: string | null | undefined
  email: string | null | undefined
}) {
  const t = useTranslations("nav")
  const pathname = usePathname()
  const router = useRouter()
  const [unread, setUnread] = useState(0)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await apiFetch("/api/notifications")
        if (!res.ok) return
        const data = await res.json().catch(() => ({}))
        if (!cancelled) setUnread(data.unreadCount ?? 0)
      } catch { /* badge silencieux */ }
    }
    load()
    const interval = setInterval(load, 60_000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [pathname])

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname.startsWith(href)

  const logout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    setLogoutError(false)
    try {
      await apiFetch("/api/auth/logout", { method: "POST" })
      router.push("/auth/login")
    } catch {
      setLogoutError(true)
      setIsLoggingOut(false)
    }
  }

  return (
    <>
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact)
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all"
              style={{
                background: active ? "rgba(99,102,241,0.12)" : "transparent",
                color: active ? "var(--primary)" : "var(--foreground-muted)",
                fontWeight: active ? 600 : 400,
              }}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {t(item.labelKey)}
              {item.href === "/dashboard/notifications" && unread > 0 && (
                <span
                  className="ml-auto min-w-4 h-4 px-1 rounded-full text-xs flex items-center justify-center text-white"
                  style={{ background: "var(--error)", fontSize: "9px" }}
                >
                  {unread > 99 ? "99+" : unread}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="p-3 border-t space-y-1" style={{ borderColor: "var(--border)" }}>
        <Link
          href="/dashboard/profile"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all hover:opacity-90"
          style={{
            background: pathname.startsWith("/dashboard/profile") ? "rgba(99,102,241,0.12)" : "transparent",
            color: "var(--foreground-muted)",
          }}
        >
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
            style={{ background: "var(--primary)" }}
          >
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium truncate" style={{ color: "var(--foreground)" }}>
              {name}
            </div>
            <div className="text-xs truncate">{email}</div>
          </div>
        </Link>
        <button
          onClick={logout}
          disabled={isLoggingOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition-colors hover:opacity-80 disabled:opacity-50"
          style={{ color: logoutError ? "var(--error)" : "var(--foreground-muted)" }}
        >
          <LogOut className="w-3.5 h-3.5" />
          {logoutError ? t("logout_error") : isLoggingOut ? t("logging_out") : t("logout")}
        </button>
      </div>
    </>
  )
}

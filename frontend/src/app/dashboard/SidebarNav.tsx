"use client"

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
} from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard", exact: true },
  { href: "/dashboard/track", icon: Map, label: "Mon parcours", exact: false },
  { href: "/dashboard/reviews", icon: BookOpen, label: "Reviews", exact: false },
  { href: "/dashboard/leaderboard", icon: Trophy, label: "Classement", exact: false },
  { href: "/dashboard/promo", icon: Users, label: "Ma promo", exact: false },
  { href: "/dashboard/profile", icon: UserCircle, label: "Mon profil", exact: false },
  { href: "/dashboard/notifications", icon: Bell, label: "Notifications", exact: false },
  { href: "/dashboard/support", icon: LifeBuoy, label: "Support", exact: false },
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
  const pathname = usePathname()
  const router = useRouter()

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname.startsWith(href)

  const logout = async () => {
    await fetch(`${apiUrl}/api/auth/logout`, { method: "POST", credentials: "include" })
    router.push("/auth/login")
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
              {item.label}
              {item.href === "/dashboard/notifications" && (
                <span
                  className="ml-auto w-4 h-4 rounded-full text-xs flex items-center justify-center text-white"
                  style={{ background: "var(--error)", fontSize: "9px" }}
                >
                  !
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
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition-colors hover:opacity-80"
          style={{ color: "var(--foreground-muted)" }}
        >
          <LogOut className="w-3.5 h-3.5" />
          Déconnexion
        </button>
      </div>
    </>
  )
}

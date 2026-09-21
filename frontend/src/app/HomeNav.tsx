"use client"

import { useState } from "react"
import Link from "next/link"
import { Menu, X, Bell } from "lucide-react"
import { useAppStore } from "@/lib/store"
import { useUser } from "@/lib/useUser"
import ThemeToggle from "@/components/ThemeToggle"
import { LanguageSwitcher } from "@/components/language-switcher"
import { useTranslations } from "next-intl"

const links = [
  { href: "/domains", key: "tracks" },
  { href: "/about", key: "approach" },
  { href: "/pricing", key: "pricing" },
]

export default function HomeNav() {
  const t = useTranslations("nav")
  const [open, setOpen] = useState(false)
  const { user, logout } = useUser()
  const notifications = useAppStore((s) => s.notifications)
  const unread = notifications.filter((n) => !n.readAt).length

  return (
    <nav className="border-b sticky top-0 z-50 backdrop-blur-md"
      style={{ borderColor: "var(--border)", background: "rgba(15,15,26,0.92)" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
            <span className="text-white font-bold text-sm">L</span>
          </div>
          <span className="font-bold text-lg">Learning OS</span>
        </Link>

        {/* Links desktop */}
        <div className="hidden md:flex items-center gap-8 text-sm" style={{ color: "var(--foreground-muted)" }}>
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white transition-colors">{t(l.key)}</Link>
          ))}
        </div>

        {/* CTA desktop + hamburger mobile */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link href="/dashboard/notifications" className="relative hidden sm:block p-2 rounded-lg transition-colors"
                style={{ color: "var(--foreground-muted)" }}>
                <Bell className="w-4 h-4" />
                {unread > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full" style={{ background: "var(--error)" }} />
                )}
              </Link>
              <Link href="/dashboard" className="hidden sm:block text-sm transition-colors"
                style={{ color: "var(--foreground-muted)" }}>
                {user.name ?? t("account")}
              </Link>
              <button
                onClick={() => logout()}
                className="hidden sm:block text-sm transition-colors"
                style={{ color: "var(--foreground-muted)" }}>
                {t("logout")}
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="hidden sm:block text-sm transition-colors"
                style={{ color: "var(--foreground-muted)" }}>
                {t("login")}
              </Link>
              <Link href="/auth/register"
                className="text-sm text-white px-4 py-2 rounded-lg font-medium"
                style={{ background: "var(--primary)" }}>
                {t("start")}
              </Link>
            </>
          )}
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <button
            onClick={() => setOpen(!open)}
            className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg"
            style={{ background: "var(--surface-2)", color: "var(--foreground)" }}
            aria-label={t("menu")}
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Menu déroulant mobile */}
      {open && (
        <div className="md:hidden border-t px-4 py-4 space-y-1"
          style={{ background: "rgba(15,15,26,0.98)", borderColor: "var(--border)" }}>
          {links.map((l) => (
            <Link key={l.href} href={l.href}
              onClick={() => setOpen(false)}
              className="flex items-center px-3 py-2.5 rounded-lg text-sm transition-colors hover:opacity-80"
              style={{ color: "var(--foreground-muted)" }}>
              {t(l.key)}
            </Link>
          ))}
          <div className="pt-2 border-t mt-2" style={{ borderColor: "var(--border)" }}>
            {user ? (
              <>
                <Link href="/dashboard"
                  onClick={() => setOpen(false)}
                  className="flex items-center px-3 py-2.5 rounded-lg text-sm"
                  style={{ color: "var(--foreground-muted)" }}>
                  {user.name ?? t("account")} {unread > 0 && `(${unread})`}
                </Link>
                <button
                  onClick={() => {
                    setOpen(false)
                    logout()
                  }}
                  className="w-full text-left flex items-center px-3 py-2.5 rounded-lg text-sm"
                  style={{ color: "var(--foreground-muted)" }}>
                  {t("logout")}
                </button>
              </>
            ) : (
              <Link href="/auth/login"
                onClick={() => setOpen(false)}
                className="flex items-center px-3 py-2.5 rounded-lg text-sm"
                style={{ color: "var(--foreground-muted)" }}>
                {t("login")}
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}

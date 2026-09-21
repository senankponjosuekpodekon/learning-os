"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import {
  LogOut,
  ClipboardList,
  LifeBuoy,
  GraduationCap,
  Briefcase,
  type LucideIcon,
} from "lucide-react"
import { apiFetch } from "@/lib/api"

// Registre d'icônes — les layouts (Server Components) passent des NOMS,
// pas des composants : les fonctions ne traversent pas la frontière RSC.
const ICONS = {
  clipboard: ClipboardList,
  lifebuoy: LifeBuoy,
  graduation: GraduationCap,
  briefcase: Briefcase,
} as const

export type StaffIconName = keyof typeof ICONS

export type StaffNavItem = {
  href: string
  iconName: StaffIconName
  labelKey: string
  exact?: boolean
}

type Props = {
  /** Titre affiché dans la sidebar (ex: "Reviewer", "Pédagogue"). */
  title: string
  iconName: StaffIconName
  /** Namespace i18n contenant les labelKey des items (ex: "reviewer"). */
  namespace: string
  items: StaffNavItem[]
  userName?: string | null
  userEmail?: string | null
  initials: string
  /** Lien "retour" optionnel (ex: "/admin" pour un admin qui visite l'interface). */
  homeHref?: string
  homeLabelKey?: string
  children: React.ReactNode
}

/**
 * Shell partagé pour les interfaces staff (reviewer, pedagogue, recruiter).
 * Sidebar desktop + topbar mobile + nav par rôle + logout.
 */
export default function StaffShell({
  title,
  iconName,
  namespace,
  items,
  userName,
  userEmail,
  initials,
  homeHref,
  homeLabelKey,
  children,
}: Props) {
  const t = useTranslations(namespace)
  const tNav = useTranslations("nav")
  const pathname = usePathname()
  const router = useRouter()

  const TitleIcon = ICONS[iconName]

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname.startsWith(href)

  const logout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" })
    router.push("/auth/login")
  }

  const navLinks = (
    <>
      {items.map((item) => {
        const active = isActive(item.href, item.exact)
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
            {(() => { const ItemIcon = ICONS[item.iconName]; return <ItemIcon className="w-4 h-4 flex-shrink-0" /> })()}
            {t(item.labelKey)}
          </Link>
        )
      })}
    </>
  )

  return (
    <div className="min-h-screen flex" style={{ background: "var(--background)" }}>
      {/* Sidebar desktop */}
      <aside
        className="hidden lg:flex w-56 flex-col border-r fixed h-full z-40"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="h-14 flex items-center gap-2 px-4 border-b" style={{ borderColor: "var(--border)" }}>
          <TitleIcon className="w-4 h-4" style={{ color: "var(--primary)" }} />
          <span className="font-bold text-sm">{title}</span>
        </div>
        <nav className="flex-1 px-2 py-3 space-y-0.5">{navLinks}</nav>
        <div className="p-3 border-t space-y-1" style={{ borderColor: "var(--border)" }}>
          {homeHref && homeLabelKey && (
            <Link
              href={homeHref}
              className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg hover:opacity-80"
              style={{ color: "var(--foreground-muted)" }}
            >
              {tNav(homeLabelKey)}
            </Link>
          )}
          <div className="flex items-center gap-3 px-3 py-2">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
              style={{ background: "var(--primary)" }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate" style={{ color: "var(--foreground)" }}>{userName}</div>
              <div className="text-xs truncate" style={{ color: "var(--foreground-muted)" }}>{userEmail}</div>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs transition-colors hover:opacity-80"
            style={{ color: "var(--foreground-muted)" }}
          >
            <LogOut className="w-3.5 h-3.5" />
            {tNav("logout")}
          </button>
        </div>
      </aside>

      {/* Contenu */}
      <div className="flex-1 lg:ml-56 min-h-screen">
        {/* Topbar mobile */}
        <div
          className="lg:hidden border-b sticky top-0 z-30"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div className="h-14 flex items-center px-4 gap-2">
            <TitleIcon className="w-4 h-4" style={{ color: "var(--primary)" }} />
            <span className="font-bold text-sm">{title}</span>
            <button
              onClick={logout}
              className="ml-auto flex items-center gap-1.5 text-xs"
              style={{ color: "var(--foreground-muted)" }}
            >
              <LogOut className="w-3.5 h-3.5" />
              {tNav("logout")}
            </button>
          </div>
          {/* Nav mobile horizontale */}
          <nav className="flex gap-1 px-3 pb-2 overflow-x-auto">
            {items.map((item) => {
              const active = isActive(item.href, item.exact)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap"
                  style={{
                    background: active ? "rgba(99,102,241,0.12)" : "var(--surface-2)",
                    color: active ? "var(--primary)" : "var(--foreground-muted)",
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {(() => { const ItemIcon = ICONS[item.iconName]; return <ItemIcon className="w-3.5 h-3.5" /> })()}
                  {t(item.labelKey)}
                </Link>
              )
            })}
          </nav>
        </div>
        {children}
      </div>
    </div>
  )
}

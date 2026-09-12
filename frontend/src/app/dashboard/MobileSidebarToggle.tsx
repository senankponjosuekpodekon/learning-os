"use client"

import { useTranslations } from "next-intl"
import { useState, useEffect, useLayoutEffect } from "react"
import { Menu, X } from "lucide-react"
import SidebarNav from "./SidebarNav"
import Link from "next/link"
import { usePathname } from "next/navigation"

export default function MobileSidebarToggle({
  initials,
  name,
  email,
}: {
  initials: string
  name: string | null | undefined
  email: string | null | undefined
}) {
  const t = useTranslations("nav")
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  // Fermer le drawer à chaque changement de route
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false)
  }, [pathname])

  // Bloquer le scroll body quand drawer ouvert
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : ""
    return () => { document.body.style.overflow = "" }
  }, [open])

  return (
    <>
      {/* Bouton hamburger — affiché uniquement sur mobile, positionné en haut à gauche */}
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden fixed top-3.5 left-4 z-50 w-7 h-7 flex items-center justify-center rounded-lg"
        style={{ background: "var(--surface-2)", color: "var(--foreground)" }}
        aria-label={t("open_menu")}
      >
        <Menu className="w-4 h-4" />
      </button>

      {/* Overlay sombre */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Drawer mobile */}
      <aside
        className="lg:hidden fixed top-0 left-0 h-full w-72 z-50 flex flex-col border-r transition-transform duration-300"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          transform: open ? "translateX(0)" : "translateX(-100%)",
        }}
      >
        {/* Header drawer */}
        <div className="h-14 flex items-center justify-between px-5 border-b" style={{ borderColor: "var(--border)" }}>
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-xs">L</span>
            </div>
            <span className="font-bold text-sm">Learning OS</span>
          </Link>
          <button
            onClick={() => setOpen(false)}
            className="w-7 h-7 flex items-center justify-center rounded-lg"
            style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}
            aria-label={t("close_menu")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <div className="flex-1 overflow-y-auto">
          <SidebarNav initials={initials} name={name} email={email} />
        </div>
      </aside>
    </>
  )
}

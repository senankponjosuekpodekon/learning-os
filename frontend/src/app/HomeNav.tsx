"use client"

import { useState } from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"

const links = [
  { href: "/domains", label: "Parcours" },
  { href: "/about", label: "Notre approche" },
  { href: "/pricing", label: "Tarifs" },
]

export default function HomeNav() {
  const [open, setOpen] = useState(false)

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
            <Link key={l.href} href={l.href} className="hover:text-white transition-colors">{l.label}</Link>
          ))}
        </div>

        {/* CTA desktop + hamburger mobile */}
        <div className="flex items-center gap-3">
          <Link href="/auth/login" className="hidden sm:block text-sm transition-colors"
            style={{ color: "var(--foreground-muted)" }}>
            Connexion
          </Link>
          <Link href="/auth/register"
            className="text-sm text-white px-4 py-2 rounded-lg font-medium"
            style={{ background: "var(--primary)" }}>
            Commencer
          </Link>
          <button
            onClick={() => setOpen(!open)}
            className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg"
            style={{ background: "var(--surface-2)", color: "var(--foreground)" }}
            aria-label="Menu"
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
              {l.label}
            </Link>
          ))}
          <div className="pt-2 border-t mt-2" style={{ borderColor: "var(--border)" }}>
            <Link href="/auth/login"
              onClick={() => setOpen(false)}
              className="flex items-center px-3 py-2.5 rounded-lg text-sm"
              style={{ color: "var(--foreground-muted)" }}>
              Connexion
            </Link>
          </div>
        </div>
      )}
    </nav>
  )
}

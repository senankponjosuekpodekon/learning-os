"use client"
import { apiFetch } from "@/lib/api"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Eye, EyeOff, ArrowRight, TrendingUp, Users, Award } from "lucide-react"

export default function LoginPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = searchParams?.get("callbackUrl") || "/dashboard"

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    const res = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    })

    setIsLoading(false)

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error || "Email ou mot de passe incorrect.")
      return
    }

    const target = callbackUrl.startsWith("/") ? callbackUrl : "/dashboard"
    router.push(target)
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--background)" }}>
      {/* Panel gauche — visuel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1A1A2E 0%, #0F0F1A 100%)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at top left, rgba(99,102,241,0.2) 0%, transparent 60%)" }} />

        <div className="flex items-center gap-2 relative z-10">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
            <span className="text-white font-bold text-sm">L</span>
          </div>
          <span className="font-bold text-lg text-white">Learning OS</span>
        </div>

        <div className="relative z-10">
          <blockquote className="text-2xl font-medium text-white leading-relaxed mb-6">
            &ldquo;J&apos;ai doublé mon salaire en 10 mois grâce à Learning OS.
            La Moulinette m&apos;a forcé à vraiment comprendre, pas juste copier.&rdquo;
          </blockquote>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white"
              style={{ background: "var(--primary)" }}>T</div>
            <div>
              <div className="text-white font-medium text-sm">Thomas D.</div>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                Vendeur → Développeur Full Stack · Promo Mars 2026
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-8 relative z-10">
          {[
            { value: "94%", label: "Taux d'insertion", icon: TrendingUp },
            { value: "+35%", label: "Salaire moyen", icon: Award },
            { value: "4.8/5", label: "Satisfaction", icon: Users },
          ].map((stat) => (
            <div key={stat.label}>
              <div className="flex items-center gap-2 text-xl font-bold" style={{ color: "var(--primary)" }}>
                <stat.icon className="w-4 h-4" />
                {stat.value}
              </div>
              <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Panel droit — formulaire */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          {/* Logo mobile */}
          <div className="flex items-center gap-2 mb-10 lg:hidden">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-sm">L</span>
            </div>
            <span className="font-bold text-lg">Learning OS</span>
          </div>

          <div className="mb-8">
            <h1 className="text-2xl font-bold mb-2">Bon retour 👋</h1>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Connecte-toi pour reprendre ton parcours là où tu t&apos;es arrêté.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">Email</label>
              <input
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="thomas@email.com"
                required
                className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-colors"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  color: "var(--foreground)",
                }}
                onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium">Mot de passe</label>
                <Link href="/auth/forgot-password" className="text-xs transition-colors hover:opacity-80"
                  style={{ color: "var(--primary)" }}>
                  Mot de passe oublié ?
                </Link>
              </div>
              <div className="relative">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full rounded-xl px-4 py-3 pr-11 text-sm outline-none transition-colors"
                  style={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                  onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ background: "var(--primary)" }}
            >
              {isLoading ? "Connexion..." : (
                <><span>Se connecter</span> <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          <p className="text-center text-sm mt-6" style={{ color: "var(--foreground-muted)" }}>
            Pas encore de compte ?{" "}
            <Link href="/auth/register" className="font-medium hover:opacity-80" style={{ color: "var(--primary)" }}>
              Commencer gratuitement
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

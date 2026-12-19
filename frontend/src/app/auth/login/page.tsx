"use client"
import { apiFetch, apiDirectUrl, API_PROXY } from "@/lib/api"
import { useAppStore } from "@/lib/store"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { Eye, EyeOff, ArrowRight, TrendingUp, Users, Award } from "lucide-react"

// Home par rôle — chaque rôle atterrit sur son interface dédiée.
function roleHome(role?: string | null): string {
  switch (role) {
    case "ADMIN":
    case "SUPER_ADMIN":
      return "/admin"
    case "REVIEWER":
      return "/reviewer"
    case "PEDAGOGUE":
      return "/pedagogue"
    case "RECRUITER":
      return "/recruiter"
    default:
      return "/dashboard"
  }
}

export default function LoginPage() {
  const t = useTranslations("login")
  const router = useRouter()
  const searchParams = useSearchParams()
  // callbackUrl explicite (param) — sinon on redirige selon le rôle après login.
  const callbackParam = searchParams?.get("callbackUrl")
  const explicitCallback = callbackParam && callbackParam.startsWith("/") && !callbackParam.startsWith("//") && !callbackParam.includes("\\") ? callbackParam : null
  const setUser = useAppStore((s) => s.setUser)

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [totp, setTotp] = useState("")
  const [needsTotp, setNeedsTotp] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, ...(totp ? { totp } : {}) }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        if (data.twoFactorRequired) setNeedsTotp(true)
        setError(data.error || t("error"))
        return
      }

      const data = await res.json().catch(() => null)
      if (data?.token && !API_PROXY) {
        const isHttps = window.location.protocol === "https:"
        document.cookie = `auth-token=${data.token}; path=/; SameSite=Lax${isHttps ? "; Secure" : ""}`
      }

      if (data?.user) {
        setUser({
          id: data.user.id,
          email: data.user.email,
          name: data.user.name,
          role: data.user.role,
        })
      }

      const target = explicitCallback ?? roleHome(data?.user?.role)
      router.push(target)
    } catch (err) {
      console.error("[login] network error", err)
      setError(t("network_error"))
    } finally {
      setIsLoading(false)
    }
  }

  function handleGoogle() {
    const redirectTo = explicitCallback ?? "/dashboard"
    window.location.href = apiDirectUrl(`/api/auth/google?redirectTo=${encodeURIComponent(redirectTo)}`)
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--background)" }}>
      {/* Panel gauche — visuel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, var(--surface) 0%, var(--background) 100%)" }}>
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse at top left, rgba(99,102,241,0.2) 0%, transparent 60%)" }} />

        <div className="flex items-center gap-2 relative z-10">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
            <span className="text-white font-bold text-sm">L</span>
          </div>
          <span className="font-bold text-lg" style={{ color: "var(--foreground)" }}>Learning OS</span>
        </div>

        <div className="relative z-10">
          <blockquote className="text-2xl font-medium leading-relaxed mb-6" style={{ color: "var(--foreground)" }}>
            &ldquo;{t("testimonial_quote")}&rdquo;
          </blockquote>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white"
              style={{ background: "var(--primary)" }}>{t("testimonial_name")?.[0] ?? "T"}</div>
            <div>
              <div className="font-medium text-sm" style={{ color: "var(--foreground)" }}>{t("testimonial_name")}</div>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                {t("testimonial_role")}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-8 relative z-10">
          {[
            { value: "stat_1_value", label: "stat_1_label", icon: TrendingUp },
            { value: "stat_2_value", label: "stat_2_label", icon: Award },
            { value: "stat_3_value", label: "stat_3_label", icon: Users },
          ].map((stat) => (
            <div key={stat.label}>
              <div className="flex items-center gap-2 text-xl font-bold" style={{ color: "var(--primary)" }}>
                <stat.icon className="w-4 h-4" />
                {t(stat.value)}
              </div>
              <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t(stat.label)}</div>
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
            <h1 className="text-2xl font-bold mb-2">{t("title")} 👋</h1>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("subtitle")}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 border rounded-xl py-3 px-4 text-sm font-medium transition-colors hover:opacity-80 mb-4"
            style={{ borderColor: "var(--border)", background: "var(--surface)" }}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {t("google")}
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
            <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("or")}</span>
            <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium mb-1.5">{t("email")}</label>
              <input
                id="login-email"
                autoComplete="username"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("email_placeholder")}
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
                <label htmlFor="login-password" className="block text-sm font-medium">{t("password")}</label>
                <Link href="/auth/forgot-password" className="text-xs transition-colors hover:opacity-80"
                  style={{ color: "var(--primary)" }}>
                  {t("forgot")}
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  autoComplete="current-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("password_placeholder")}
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
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needsTotp && (
              <div>
                <label htmlFor="login-totp" className="block text-sm font-medium mb-1.5">{t("totp_label")}</label>
                <input
                  id="login-totp"
                  name="totp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={totp}
                  onChange={(e) => setTotp(e.target.value.replace(/\D/g, ""))}
                  required
                  className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                  style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--foreground)" }}
                />
              </div>
            )}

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
              {isLoading ? `${t("submit")}...` : (
                <><span>{t("submit")}</span> <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </form>

          <p className="text-center text-sm mt-6" style={{ color: "var(--foreground-muted)" }}>
            {t("no_account")}{" "}
            <Link href="/auth/register" className="font-medium hover:opacity-80" style={{ color: "var(--primary)" }}>
              {t("register")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

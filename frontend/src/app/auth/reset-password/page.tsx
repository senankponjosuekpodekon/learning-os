"use client"

import { useState, Suspense } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useRouter, useSearchParams } from "next/navigation"
import { apiFetch } from "@/lib/api"
import { Eye, EyeOff, Loader2, ArrowRight } from "lucide-react"

function ResetPasswordForm() {
  const t = useTranslations("auth")
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams?.get("token") ?? ""

  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (!token) {
      setError(t("reset_missing_token"))
      return
    }
    if (password.length < 8) {
      setError(t("reset_password_too_short"))
      return
    }
    if (password !== confirm) {
      setError(t("reset_password_mismatch"))
      return
    }

    setLoading(true)
    const res = await apiFetch("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    })
    setLoading(false)

    if (res.ok) {
      setSuccess(true)
      setTimeout(() => router.push("/auth/login"), 2000)
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || t("reset_error"))
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
      <div className="w-full max-w-md rounded-2xl border p-8 shadow-lg" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <h1 className="text-2xl font-bold mb-2">{t("reset_title")}</h1>
        <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
          {t("reset_description")}
        </p>

        {success ? (
          <div className="rounded-xl px-4 py-3 text-sm mb-4" style={{ background: "rgba(16,185,129,0.1)", color: "var(--success)", border: "1px solid rgba(16,185,129,0.2)" }}>
            {t("reset_success")}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5">{t("new_password_label")}</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("password_placeholder")}
                  required
                  minLength={8}
                  className="w-full rounded-xl px-4 py-3 pr-11 text-sm outline-none"
                  style={{ background: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" }}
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

            <div>
              <label className="block text-sm font-medium mb-1.5">{t("confirm_password_label")}</label>
              <input
                type={showPassword ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder={t("password_placeholder")}
                required
                className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                style={{ background: "var(--background)", border: "1px solid var(--border)", color: "var(--foreground)" }}
              />
            </div>

            {error && (
              <div className="rounded-xl px-4 py-3 text-sm" style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !token}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ background: "var(--primary)" }}
            >
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> {t("reset_loading")}</> : (<><span>{t("reset_submit")}</span> <ArrowRight className="w-4 h-4" /></>)}
            </button>
          </form>
        )}

        <p className="text-center text-sm mt-6" style={{ color: "var(--foreground-muted)" }}>
          <Link href="/auth/login" className="font-medium hover:opacity-80" style={{ color: "var(--primary)" }}>
            {t("back_to_login")}
          </Link>
        </p>
      </div>
    </div>
  )
}

function ResetPasswordFallback() {
  const t = useTranslations("auth")
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ color: "var(--foreground-muted)" }}>
      {t("reset_loading_fallback")}
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordForm />
    </Suspense>
  )
}

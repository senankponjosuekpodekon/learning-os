"use client"
import { apiFetch, apiDirectUrl, API_PROXY } from "@/lib/api"
import { useAppStore } from "@/lib/store"

import { useTranslations } from "next-intl"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, ArrowRight, Check } from "lucide-react"

function getTrackTypes(t: ReturnType<typeof useTranslations>) {
  return [
    { id: "FULL_RECONVERSION", icon: "🔄", title: t("track_full_reconversion_title"), desc: t("track_full_reconversion_desc"), duration: t("track_full_reconversion_duration") },
    { id: "SPECIALIZATION", icon: "🎯", title: t("track_specialization_title"), desc: t("track_specialization_desc"), duration: t("track_specialization_duration") },
    { id: "UPSKILLING", icon: "🚀", title: t("track_upskilling_title"), desc: t("track_upskilling_desc"), duration: t("track_upskilling_duration") },
  ]
}

function getFundingOptions(t: ReturnType<typeof useTranslations>) {
  return [
    { id: "CPF", label: t("funding_cpf") },
    { id: "OPCO", label: t("funding_opco") },
    { id: "PERSONAL", label: t("funding_personal") },
    { id: "UNKNOWN", label: t("funding_unknown") },
  ]
}

export default function RegisterPage() {
  const t = useTranslations("register")
  const trackTypes = getTrackTypes(t)
  const fundingOptions = getFundingOptions(t)
  const router = useRouter()
  const setUser = useAppStore((s) => s.setUser)
  const [step, setStep] = useState(1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    currentJob: "",
    weeklyHours: "",
    language: "FR",
    trackType: "",
    funding: "",
  })

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const handleGoogleSignup = () => {
    window.location.href = apiDirectUrl("/api/auth/google?redirectTo=/onboarding/entry-test")
  }

  const handleNext = () => {
    if (step === 1) {
      if (!form.firstName || !form.lastName || !form.email || !form.password) {
        setError(t("error_required_fields"))
        return
      }
      if (form.password.length < 8) {
        setError(t("error_password_length"))
        return
      }
    }
    setError("")
    setStep((s) => s + 1)
  }

  const handleSubmit = async () => {
    setIsLoading(true)
    setError("")
    try {
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || t("error_generic"))
        setIsLoading(false)
        return
      }

      const loginRes = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.email, password: form.password }),
      })

      if (loginRes.ok) {
        const loginData = await loginRes.json().catch(() => null)
        if (loginData?.token) {
          // Cookie sur le domaine frontend — requis pour les server components.
          const isHttps = window.location.protocol === "https:"
          if (!API_PROXY) document.cookie = `auth-token=${loginData.token}; path=/; SameSite=Lax${isHttps ? "; Secure" : ""}; max-age=${7 * 24 * 60 * 60}`
        }
        if (loginData?.user) {
          setUser(loginData.user)
        }
        // Nouveau learner → onboarding (wizard → entry-test → dashboard).
        router.push("/onboarding")
      } else {
        router.push("/auth/login")
      }
    } catch {
      setError(t("error_network"))
      setIsLoading(false)
    }
  }

  const inputStyle = {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    color: "var(--foreground)",
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="flex items-center gap-2 mb-10">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-sm">L</span>
            </div>
            <span className="font-bold text-lg">Learning OS</span>
          </Link>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all"
                style={{
                  background: step >= s ? "var(--primary)" : "var(--surface)",
                  color: step >= s ? "white" : "var(--foreground-muted)",
                  border: step >= s ? "none" : "1px solid var(--border)",
                }}
              >
                {step > s ? <Check className="w-4 h-4" /> : s}
              </div>
              {s < 3 && (
                <div className="flex-1 h-px w-16 transition-all" style={{ background: step > s ? "var(--primary)" : "var(--border)" }} />
              )}
            </div>
          ))}
          <span className="ml-2 text-xs" style={{ color: "var(--foreground-muted)" }}>
            {step === 1 ? t("step_account") : step === 2 ? t("step_profile") : t("step_goal")}
          </span>
        </div>

        {/* Step 1 — Compte */}
        {step === 1 && (
          <div>
            <h1 className="text-2xl font-bold mb-2">{t("create_account_title")}</h1>
            <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
              {t("create_account_subtitle")}
            </p>

            <button
              type="button"
              onClick={handleGoogleSignup}
              className="w-full flex items-center justify-center gap-3 border rounded-xl py-3 px-4 text-sm font-medium transition-colors hover:opacity-80 mb-6"
              style={{ borderColor: "var(--border)", background: "var(--surface)" }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              {t("google_signup")}
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
              <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("or")}</span>
              <div className="flex-1 h-px" style={{ background: "var(--border)" }} />
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1.5">{t("first_name")}</label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={(e) => update("firstName", e.target.value)}
                    placeholder={t("first_name")}
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                    style={inputStyle}
                    onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                    onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">{t("last_name")}</label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={(e) => update("lastName", e.target.value)}
                    placeholder={t("last_name")}
                    className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                    style={inputStyle}
                    onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                    onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">{t("email")}</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder={t("email")}
                  className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                  style={inputStyle}
                  onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                  onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">{t("password")}</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => update("password", e.target.value)}
                    placeholder={t("password_placeholder")}
                    className="w-full rounded-xl px-4 py-3 pr-11 text-sm outline-none"
                    style={inputStyle}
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
            </div>
          </div>
        )}

        {/* Step 2 — Profil */}
        {step === 2 && (
          <div>
            <h1 className="text-2xl font-bold mb-2">{t("profile_title")}</h1>
            <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
              {t("profile_subtitle")}
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">{t("current_job")}</label>
                <input
                  type="text"
                  value={form.currentJob}
                  onChange={(e) => update("currentJob", e.target.value)}
                  placeholder={t("current_job_placeholder")}
                  className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                  style={inputStyle}
                  onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                  onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">{t("weekly_hours")}</label>
                <select
                  value={form.weeklyHours}
                  onChange={(e) => update("weeklyHours", e.target.value)}
                  className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                  style={{ ...inputStyle, appearance: "none" }}
                >
                  <option value="">{t("weekly_hours_placeholder")}</option>
                  <option value="5">{t("weekly_hours_5")}</option>
                  <option value="10">{t("weekly_hours_10")}</option>
                  <option value="15">{t("weekly_hours_15")}</option>
                  <option value="20">{t("weekly_hours_20")}</option>
                  <option value="40">{t("weekly_hours_40")}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">{t("preferred_language")}</label>
                <div className="grid grid-cols-2 gap-3">
                  {[["FR", t("french")], ["EN", t("english")]].map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => update("language", val)}
                      className="py-3 rounded-xl text-sm font-medium border transition-all"
                      style={{
                        background: form.language === val ? "rgba(99,102,241,0.15)" : "var(--surface)",
                        borderColor: form.language === val ? "var(--primary)" : "var(--border)",
                        color: form.language === val ? "var(--primary)" : "var(--foreground)",
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1.5">{t("funding")}</label>
                <div className="grid grid-cols-2 gap-2">
                  {fundingOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update("funding", opt.id)}
                      className="py-2.5 rounded-xl text-sm border transition-all"
                      style={{
                        background: form.funding === opt.id ? "rgba(99,102,241,0.15)" : "var(--surface)",
                        borderColor: form.funding === opt.id ? "var(--primary)" : "var(--border)",
                        color: form.funding === opt.id ? "var(--primary)" : "var(--foreground)",
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3 — Objectif */}
        {step === 3 && (
          <div>
            <h1 className="text-2xl font-bold mb-2">{t("goal_title")}</h1>
            <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
              {t("goal_subtitle")}
            </p>

            <div className="space-y-3 mb-6">
              {trackTypes.map((track) => (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => update("trackType", track.id)}
                  className="w-full flex items-start gap-4 p-4 rounded-xl border text-left transition-all"
                  style={{
                    background: form.trackType === track.id ? "rgba(99,102,241,0.1)" : "var(--surface)",
                    borderColor: form.trackType === track.id ? "var(--primary)" : "var(--border)",
                  }}
                >
                  <span className="text-2xl mt-0.5">{track.icon}</span>
                  <div className="flex-1">
                    <div className="font-semibold text-sm mb-0.5">{track.title}</div>
                    <div className="text-xs mb-1" style={{ color: "var(--foreground-muted)" }}>{track.desc}</div>
                    <div className="text-xs font-medium" style={{ color: "var(--primary)" }}>{t("duration_prefix")} {track.duration}</div>
                  </div>
                  <div
                    className="w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 flex-shrink-0"
                    style={{ borderColor: form.trackType === track.id ? "var(--primary)" : "var(--border)" }}
                  >
                    {form.trackType === track.id && (
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--primary)" }} />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Erreur */}
        {error && (
          <div className="mt-4 rounded-xl px-4 py-3 text-sm"
            style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}>
            {error}
          </div>
        )}

        {/* Navigation */}
        <div className="flex items-center gap-3 mt-6">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="flex-1 py-3 rounded-xl text-sm font-medium border transition-colors hover:opacity-80"
              style={{ borderColor: "var(--border)", background: "var(--surface)" }}
            >
              {t("back")}
            </button>
          )}
          <button
            type="button"
            onClick={step < 3 ? handleNext : handleSubmit}
            disabled={isLoading || (step === 3 && !form.trackType)}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--primary)" }}
          >
            {isLoading ? t("loading") : step < 3 ? (
              <><span>{t("continue")}</span><ArrowRight className="w-4 h-4" /></>
            ) : (
              <><span>{t("create_account")}</span><ArrowRight className="w-4 h-4" /></>
            )}
          </button>
        </div>

        <p className="text-center text-sm mt-6" style={{ color: "var(--foreground-muted)" }}>
          {t("already_account")}{" "}
          <Link href="/auth/login" className="font-medium hover:opacity-80" style={{ color: "var(--primary)" }}>
            {t("login")}
          </Link>
        </p>
      </div>
    </div>
  )
}

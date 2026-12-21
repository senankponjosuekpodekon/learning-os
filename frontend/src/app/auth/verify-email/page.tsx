"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { apiFetch } from "@/lib/api"

type Status = "loading" | "success" | "error"

function VerifyEmailContent() {
  const t = useTranslations("auth")
  const params = useSearchParams()
  const [status, setStatus] = useState<Status>("loading")
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    const token = params.get("token")
    if (!token) {
      setStatus("error")
      return
    }
    apiFetch("/api/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) })
      .then((res) => setStatus(res.ok ? "success" : "error"))
      .catch(() => setStatus("error"))
  }, [params])

  const message =
    status === "loading" ? t("verify_email_loading") : status === "success" ? t("verify_email_success") : t("verify_email_error")

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center" style={{ background: "var(--background)" }}>
      <div className="max-w-md rounded-xl border p-8 shadow-lg" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <p role="status" aria-live="polite" style={{ color: "var(--foreground)" }}>
          {message}
        </p>
        {status !== "loading" && (
          <div className="mt-6">
            <Link
              href="/auth/login"
              className="px-4 py-2 rounded-lg text-sm font-medium text-white"
              style={{ background: "var(--primary)" }}
            >
              {t("login_link")}
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  )
}

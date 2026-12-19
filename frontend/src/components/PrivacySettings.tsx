"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { useUser } from "@/lib/useUser"

export default function PrivacySettings() {
  const t = useTranslations("privacy")
  const { logout } = useUser()
  const [isPublic, setIsPublic] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [showDelete, setShowDelete] = useState(false)
  const [confirm, setConfirm] = useState("")
  const [password, setPassword] = useState("")

  useEffect(() => {
    apiFetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setIsPublic(Boolean(d?.user?.isPublicProfile)))
      .catch(() => setIsPublic(false))
  }, [])

  async function toggle() {
    if (isPublic === null) return
    setBusy(true)
    setMessage(null)
    const next = !isPublic
    const res = await apiFetch("/api/users/profile-visibility", { method: "PATCH", body: JSON.stringify({ isPublicProfile: next }) })
    if (res.ok) setIsPublic(next)
    else setMessage(t("error"))
    setBusy(false)
  }

  async function exportData() {
    setBusy(true)
    setMessage(null)
    const res = await apiFetch("/api/users/me/export")
    if (!res.ok) {
      setMessage(t("error"))
      setBusy(false)
      return
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "learning-os-export.json"
    a.click()
    URL.revokeObjectURL(url)
    setBusy(false)
  }

  async function deleteAccount() {
    setBusy(true)
    setMessage(null)
    const res = await apiFetch("/api/users/me", {
      method: "DELETE",
      body: JSON.stringify({ confirm, ...(password ? { password } : {}) }),
    })
    if (res.ok) {
      logout("/")
      return
    }
    const data = await res.json().catch(() => ({}))
    setMessage(data.error || t("error"))
    setBusy(false)
  }

  return (
    <div className="border rounded-2xl p-6 space-y-4" style={{ borderColor: "var(--border)" }}>
      <h2 className="font-semibold">{t("title")}</h2>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={Boolean(isPublic)} disabled={busy || isPublic === null} onChange={toggle} className="mt-1" />
        <span>
          <span className="font-medium">{t("public_profile")}</span>
          <span className="block opacity-70">{t("public_profile_hint")}</span>
        </span>
      </label>

      <button type="button" onClick={exportData} disabled={busy} className="text-sm underline">
        {t("export")}
      </button>

      <div>
        {!showDelete ? (
          <button type="button" onClick={() => setShowDelete(true)} className="text-sm text-red-600 underline">
            {t("delete")}
          </button>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="opacity-80">{t("delete_warning")}</p>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="SUPPRIMER" className="border rounded px-2 py-1 w-full" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("password")} autoComplete="current-password" className="border rounded px-2 py-1 w-full" />
            <button type="button" onClick={deleteAccount} disabled={busy || confirm !== "SUPPRIMER"} className="rounded bg-red-600 text-white px-3 py-1 disabled:opacity-50">
              {t("delete_confirm")}
            </button>
          </div>
        )}
      </div>

      {message && <p className="text-sm text-red-600">{message}</p>}
    </div>
  )
}

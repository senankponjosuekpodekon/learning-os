"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations } from "next-intl"
import { useState, useTransition } from "react"
import Link from "next/link"
import { Shield, UserCheck, UserX, ChevronDown, Building2 } from "lucide-react"

const ROLES = ["LEARNER", "REVIEWER", "ADMIN", "SUPER_ADMIN", "RECRUITER"] as const
type Role = typeof ROLES[number]

const ROLE_KEYS: Record<Role, string> = {
  LEARNER: "role_learner",
  REVIEWER: "role_reviewer",
  ADMIN: "role_admin",
  SUPER_ADMIN: "role_super_admin",
  RECRUITER: "role_recruiter",
}

const ROLE_STYLES: Record<Role, { color: string; bg: string }> = {
  LEARNER: { color: "var(--foreground-muted)", bg: "var(--surface-2)" },
  REVIEWER: { color: "#10b981", bg: "rgba(16,185,129,0.1)" },
  ADMIN: { color: "#6366f1", bg: "rgba(99,102,241,0.1)" },
  SUPER_ADMIN: { color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  RECRUITER: { color: "#3b82f6", bg: "rgba(59,130,246,0.1)" },
}

export type User = {
  id: string
  name: string | null
  email: string | null
  role: string
  isActive: boolean
  firstName: string | null
  lastName: string | null
  companyId: string | null
  createdAt: string
  enrollments: Array<{ track: { name: string }; gpa: { currentGpa: number } | null; seriousnessScore: { total: number } | null }>
  _count: { submissions: number }
}

export type Company = { id: string; name: string }

function RoleBadge({ role }: { role: string }) {
  const t = useTranslations("admin")
  const cfg = ROLE_STYLES[role as Role] ?? ROLE_STYLES.LEARNER
  const labelKey = ROLE_KEYS[role as Role] ?? ROLE_KEYS.LEARNER
  return (
    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium"
      style={{ background: cfg.bg, color: cfg.color }}>
      {role === "ADMIN" || role === "SUPER_ADMIN" ? <Shield className="w-3 h-3" /> : role === "RECRUITER" ? <Building2 className="w-3 h-3" /> : null}
      {t(labelKey)}
    </span>
  )
}

function UserRow({ user, companies, currentUserId }: { user: User; companies: Company[]; currentUserId: string }) {
  const t = useTranslations("admin")
  const [role, setRole] = useState(user.role)
  const [companyId, setCompanyId] = useState(user.companyId ?? "")
  const [showCompanySelect, setShowCompanySelect] = useState(false)
  const [active, setActive] = useState(user.isActive)
  const [showRoleMenu, setShowRoleMenu] = useState(false)
  const [isPending, startTransition] = useTransition()

  const enrollment = user.enrollments[0]
  const gpa = enrollment?.gpa?.currentGpa
  const seriousness = enrollment?.seriousnessScore?.total
  const displayName = user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.name ?? "—"

  const submitRole = (newRole: Role, newCompanyId: string | null) => {
    startTransition(async () => {
      const res = await apiFetch(`/api/admin/users/${user.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: newRole, companyId: newCompanyId }),
      })
      if (res.ok) {
        setRole(newRole)
        setCompanyId(newCompanyId ?? "")
        setShowCompanySelect(false)
      } else {
        const data = await res.json().catch(() => ({}))
        alert(data.error ?? t("users_role_error"))
      }
    })
  }

  const changeRole = (newRole: Role) => {
    setShowRoleMenu(false)
    if (newRole === role && !showCompanySelect) return
    if (newRole === "RECRUITER") {
      setShowCompanySelect(true)
    } else {
      submitRole(newRole, null)
    }
  }

  const toggleActive = () => {
    startTransition(async () => {
      const res = await apiFetch(`/api/admin/users/${user.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !active }),
      })
      if (res.ok) setActive(!active)
    })
  }

  const isSelf = user.id === currentUserId

  return (
    <div className="grid grid-cols-12 gap-3 px-5 py-3.5 items-center transition-colors hover:bg-opacity-50"
      style={{ opacity: active ? 1 : 0.5 }}>
      {/* Nom + email */}
      <div className="col-span-3">
        <div className="text-sm font-medium">{displayName}</div>
        <div className="text-xs truncate mt-0.5" style={{ color: "var(--foreground-muted)" }}>{user.email}</div>
      </div>

      {/* Parcours */}
      <div className="col-span-2 text-xs truncate" style={{ color: "var(--foreground-muted)" }}>
        {enrollment?.track.name ?? <span className="italic">{t("users_not_enrolled")}</span>}
      </div>

      {/* GPA */}
      <div className="col-span-1 text-center">
        {gpa != null ? (
          <span className="text-sm font-bold" style={{ color: gpa >= 14 ? "var(--success)" : gpa >= 10 ? "var(--warning)" : "var(--error)" }}>
            {gpa.toFixed(1)}
          </span>
        ) : <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>—</span>}
      </div>

      {/* Sérieux */}
      <div className="col-span-1 text-center">
        {seriousness != null ? (
          <span className="text-xs font-medium" style={{ color: seriousness >= 80 ? "var(--success)" : seriousness >= 60 ? "var(--warning)" : "var(--error)" }}>
            {seriousness}
          </span>
        ) : <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>—</span>}
      </div>

      {/* Rôle — select inline */}
      <div className="col-span-2 relative">
        <button
          onClick={() => !isSelf && setShowRoleMenu(!showRoleMenu)}
          disabled={isSelf || isPending}
          className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition-opacity disabled:opacity-50"
          style={{ background: "transparent" }}
          title={isSelf ? t("users_no_self_role") : undefined}
        >
          <RoleBadge role={role} />
          {!isSelf && <ChevronDown className="w-3 h-3" style={{ color: "var(--foreground-muted)" }} />}
        </button>
        {showRoleMenu && (
          <div className="absolute left-0 top-8 z-20 border rounded-xl shadow-xl overflow-hidden min-w-36"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            {ROLES.map((r) => (
              <button key={r} onClick={() => changeRole(r)}
                className="w-full text-left px-3 py-2 text-xs hover:opacity-80 flex items-center gap-2"
                style={{ background: r === role ? "rgba(99,102,241,0.08)" : "transparent" }}>
                <RoleBadge role={r} />
              </button>
            ))}
          </div>
        )}
        {(showCompanySelect || role === "RECRUITER") && (
          <div className="absolute left-0 top-16 z-20 w-56 border rounded-xl p-2 shadow-xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg text-xs outline-none border mb-2"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            >
              <option value="">{t("users_select_company")}</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <button
              onClick={() => companyId && submitRole("RECRUITER", companyId)}
              disabled={!companyId || isPending}
              className="w-full text-xs text-white px-2 py-1.5 rounded-lg font-medium disabled:opacity-50"
              style={{ background: "var(--primary)" }}
            >
              {t("users_validate")}
            </button>
          </div>
        )}
      </div>

      {/* Statut actif */}
      <div className="col-span-1 flex justify-center">
        <button onClick={toggleActive} disabled={isPending}
          className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-opacity hover:opacity-70"
          style={{
            background: active ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
            color: active ? "var(--success)" : "var(--error)",
          }}>
          {active ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
          {active ? t("users_active") : t("users_inactive")}
        </button>
      </div>

      {/* Liens */}
      <div className="col-span-2 flex justify-end gap-2">
        <Link href={`/profil/${user.id}`} target="_blank"
          className="text-xs px-2.5 py-1.5 rounded-lg border hover:opacity-80"
          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
          {t("users_profile")}
        </Link>
      </div>
    </div>
  )
}

export default function UsersClient({ users, companies, currentUserId }: { users: User[]; companies: Company[]; currentUserId: string }) {
  const t = useTranslations("admin")
  const [filterRole, setFilterRole] = useState<Role | "ALL">("ALL")
  const [filterActive, setFilterActive] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL")

  const filtered = users.filter((u) => {
    if (filterRole !== "ALL" && u.role !== filterRole) return false
    if (filterActive === "ACTIVE" && !u.isActive) return false
    if (filterActive === "INACTIVE" && u.isActive) return false
    return true
  })

  return (
    <>
      {/* Filtres rapides */}
      <div className="flex flex-wrap gap-2 mb-6">
        {(["ALL", ...ROLES] as const).map((r) => (
          <button key={r} onClick={() => setFilterRole(r as Role | "ALL")}
            className="text-xs px-3 py-1.5 rounded-full border transition-all"
            style={{
              borderColor: filterRole === r ? "var(--primary)" : "var(--border)",
              background: filterRole === r ? "rgba(99,102,241,0.1)" : "transparent",
              color: filterRole === r ? "var(--primary)" : "var(--foreground-muted)",
            }}>
            {r === "ALL" ? t("users_all_count", { count: users.length }) : t(ROLE_KEYS[r as Role])}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          {(["ALL", "ACTIVE", "INACTIVE"] as const).map((s) => (
            <button key={s} onClick={() => setFilterActive(s)}
              className="text-xs px-3 py-1.5 rounded-full border transition-all"
              style={{
                borderColor: filterActive === s ? "var(--primary)" : "var(--border)",
                background: filterActive === s ? "rgba(99,102,241,0.1)" : "transparent",
                color: filterActive === s ? "var(--primary)" : "var(--foreground-muted)",
              }}>
              {s === "ALL" ? t("users_all_statuses") : s === "ACTIVE" ? t("users_active_plural") : t("users_inactive_plural")}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto"><div className="border rounded-2xl overflow-hidden min-w-[640px]" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        {/* En-têtes */}
        <div className="grid grid-cols-12 gap-3 px-5 py-3 border-b text-xs font-semibold uppercase tracking-wider"
          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)", background: "var(--surface-2)" }}>
          <div className="col-span-3">{t("users_col_user")}</div>
          <div className="col-span-2">{t("users_col_track")}</div>
          <div className="col-span-1 text-center">{t("users_col_gpa")}</div>
          <div className="col-span-1 text-center">{t("users_col_seriousness")}</div>
          <div className="col-span-2">{t("users_col_role")}</div>
          <div className="col-span-1 text-center">{t("users_col_status")}</div>
          <div className="col-span-2 text-right">{t("users_col_actions")}</div>
        </div>

        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("users_empty")}
            </div>
          ) : (
            filtered.map((u) => <UserRow key={u.id} user={u} companies={companies} currentUserId={currentUserId} />)
          )}
        </div>
      </div>
      </div>

      <div className="mt-3 text-xs" style={{ color: "var(--foreground-muted)" }}>
        {filtered.length > 1 ? t("users_shown_plural", { filtered: filtered.length, total: users.length }) : t("users_shown", { filtered: filtered.length, total: users.length })}
      </div>
    </>
  )
}

import { apiFetchServer } from "@/lib/api"
import { getLocale, getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import {
  Clock,
  Target,
  ChevronRight,
  Flame,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  Lock,
} from "lucide-react"
import { EmptyState } from "@/components/empty-state"

function GpaGauge({ value }: { value: number }) {
  const pct = Math.min((value / 20) * 100, 100)
  const color =
    value >= 16 ? "#10B981" : value >= 12 ? "#F59E0B" : value >= 8 ? "#F97316" : "#EF4444"
  const circumference = 2 * Math.PI * 54
  const strokeDashoffset = circumference - (pct / 100) * circumference

  return (
    <div className="relative w-36 h-36 flex items-center justify-center">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="54" fill="none" stroke="var(--surface-2)" strokeWidth="10" />
        <circle
          cx="60" cy="60" r="54"
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{ transition: "stroke-dashoffset 1s ease" }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-2xl font-bold" style={{ color }}>{value.toFixed(1)}</div>
        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>/20</div>
      </div>
    </div>
  )
}

function SeriousnessBar({ label, value }: { label: string; value: number }) {
  const color =
    value >= 80 ? "#10B981" : value >= 60 ? "#F59E0B" : value >= 40 ? "#F97316" : "#EF4444"
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span style={{ color: "var(--foreground-muted)" }}>{label}</span>
        <span className="font-medium" style={{ color }}>{value}%</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${value}%`, background: color }}
        />
      </div>
    </div>
  )
}

function ModuleStatusIcon({ status }: { status: string }) {
  if (status === "COMPLETED") return <CheckCircle2 className="w-4 h-4" style={{ color: "var(--success)" }} />
  if (status === "IN_PROGRESS" || status === "AVAILABLE") return <BookOpen className="w-4 h-4" style={{ color: "var(--primary)" }} />
  if (status === "FAILED") return <AlertCircle className="w-4 h-4" style={{ color: "var(--error)" }} />
  return <Lock className="w-4 h-4" style={{ color: "var(--foreground-muted)" }} />
}

type DashboardUser = {
  firstName?: string | null
  name?: string | null
  enrollments: {
    gpa?: { currentGpa?: number } | null
    seriousnessScore?: {
      total?: number
      presenceScore?: number
      deadlineScore?: number
      consistencyScore?: number
      engagementScore?: number
    } | null
    track?: { name?: string; domain?: { name?: string } } | null
    moduleProgresses: {
      id: string
      status: string
      deadline?: string | null
      lastScore?: number | null
      module: {
        code: string
        title: string
        description: string
        durationDays: number
        gpaWeight: number
      }
    }[]
  }[]
  promoMembers: {
    promo?: { name?: string; _count?: { members?: number } } | null
  }[]
}

export default async function DashboardPage() {
  const t = await getTranslations("dashboard")
  const locale = await getLocale()
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/dashboard", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { user: DashboardUser }
  const user = data.user

  const enrollment = user?.enrollments[0]
  const gpa = enrollment?.gpa?.currentGpa ?? 0
  const seriousness = enrollment?.seriousnessScore
  const track = enrollment?.track
  const promo = user?.promoMembers[0]?.promo
  const progresses = enrollment?.moduleProgresses ?? []
  type Progress = (typeof progresses)[number]
  const currentModule = progresses.find(
    (p: Progress) => p.status === "IN_PROGRESS" || p.status === "AVAILABLE"
  )
  const completedCount = progresses.filter((p: Progress) => p.status === "COMPLETED").length

  const firstName = user?.firstName ?? user?.name?.split(" ")[0] ?? ""

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1">
          {firstName ? t("welcome", { name: firstName }) : t("welcome_no_name")} 👋
        </h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
          {currentModule?.deadline && (
            <>
              {" · "}
              <span style={{ color: "var(--warning)" }}>
                {t("deadline")} : {new Date(currentModule.deadline).toLocaleDateString(locale, { day: "numeric", month: "short" })}
              </span>
            </>
          )}
        </p>
      </div>

      {!enrollment ? (
        /* Pas encore inscrit */
        <div
          className="border rounded-2xl p-12 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div className="text-4xl mb-4">🎯</div>
          <h2 className="text-xl font-bold mb-2">{t("no_enrollment")}</h2>
          <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
            {t("no_enrollment_subtitle")}
          </p>
          <Link
            href="/domains"
            className="inline-flex items-center gap-2 text-white px-6 py-3 rounded-xl font-medium text-sm"
            style={{ background: "var(--primary)" }}
          >
            {t("cta_tracks")} <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Row 1 — GPA + Sérieux + Promo */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* GPA */}
            <div
              className="border rounded-2xl p-6 flex flex-col items-center text-center"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="text-xs font-medium mb-3 uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
                {t("gpa_title")}
              </div>
              <GpaGauge value={gpa} />
              <div className="mt-3 text-xs" style={{ color: "var(--foreground-muted)" }}>
                {t("cert_goal")}
              </div>
              <div
                className="mt-2 text-xs px-2 py-0.5 rounded-full"
                style={{
                  background: gpa >= 14 ? "rgba(16,185,129,0.15)" : "rgba(245,158,11,0.15)",
                  color: gpa >= 14 ? "var(--success)" : "var(--warning)",
                }}
              >
                {gpa >= 14 ? `✓ ${t("cert_eligible")}` : t("cert_missing", { points: (14 - gpa).toFixed(1) })}
              </div>
            </div>

            {/* Score sérieux */}
            <div
              className="border rounded-2xl p-6"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
                  {t("seriousness_title")}
                </div>
                <div
                  className="text-lg font-bold"
                  style={{
                    color:
                      seriousness == null ? "var(--foreground-muted)"
                        : (seriousness.total ?? 0) >= 80 ? "var(--success)"
                        : (seriousness.total ?? 0) >= 60 ? "var(--warning)"
                        : "var(--error)",
                  }}
                >
                  {seriousness?.total ?? "—"}
                  <span className="text-xs font-normal" style={{ color: "var(--foreground-muted)" }}>/100</span>
                </div>
              </div>
              {seriousness == null ? (
                <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {t("seriousness_empty")}
                </p>
              ) : (
                <div className="space-y-3">
                  <SeriousnessBar label={t("presence")} value={seriousness.presenceScore ?? 0} />
                  <SeriousnessBar label={t("deadlines")} value={seriousness.deadlineScore ?? 0} />
                  <SeriousnessBar label={t("regularity")} value={seriousness.consistencyScore ?? 0} />
                  <SeriousnessBar label={t("engagement")} value={seriousness.engagementScore ?? 0} />
                </div>
              )}
            </div>

            {/* Promo + Progression */}
            <div
              className="border rounded-2xl p-6 flex flex-col gap-4"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              {promo && (
                <div>
                  <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
                    {t("my_promo")}
                  </div>
                  <div className="font-semibold text-sm">{promo.name}</div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                    {t("learners_count", { count: promo._count?.members ?? 0, domain: track?.domain?.name ?? "" })}
                  </div>
                  <Link
                    href="/dashboard/promo"
                    className="inline-flex items-center gap-1 text-xs mt-2 font-medium"
                    style={{ color: "var(--primary)" }}
                  >
                    {t("view_forum")} <ChevronRight className="w-3 h-3" />
                  </Link>
                </div>
              )}

              <div className="border-t pt-4" style={{ borderColor: "var(--border)" }}>
                <div className="flex justify-between text-xs mb-2">
                  <span style={{ color: "var(--foreground-muted)" }}>{t("progression")}</span>
                  <span className="font-medium">{t("modules_count", { completed: completedCount, total: progresses.length })}</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${progresses.length > 0 ? (completedCount / progresses.length) * 100 : 0}%`,
                      background: "var(--primary)",
                    }}
                  />
                </div>
                <div className="flex items-center gap-1 mt-2 text-xs" style={{ color: "var(--foreground-muted)" }}>
                  <Flame className="w-3 h-3" style={{ color: "var(--accent)" }} />
                  {t("track_label", { track: track?.name ?? "" })}
                </div>
              </div>
            </div>
          </div>

          {/* Row 2 — Module en cours */}
          {currentModule && (
            <div
              className="border rounded-2xl p-6"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
                  {t("current_module")}
                </div>
                {currentModule.deadline && (
                  <div
                    className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full"
                    style={{ background: "rgba(245,158,11,0.1)", color: "var(--warning)" }}
                  >
                    <Clock className="w-3 h-3" />
                    {t("deadline_label")}{" "}
                    {new Date(currentModule.deadline).toLocaleDateString(locale, {
                      day: "numeric",
                      month: "short",
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="text-xs font-mono px-2 py-0.5 rounded"
                      style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}
                    >
                      {currentModule.module.code}
                    </span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{
                        background: currentModule.status === "IN_PROGRESS"
                          ? "rgba(99,102,241,0.15)"
                          : "rgba(16,185,129,0.15)",
                        color: currentModule.status === "IN_PROGRESS"
                          ? "var(--primary)"
                          : "var(--success)",
                      }}
                    >
                      {currentModule.status === "IN_PROGRESS" ? t("status_in_progress") : t("status_unlocked")}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mb-1">{currentModule.module.title}</h3>
                  <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                    {currentModule.module.description}
                  </p>
                  {currentModule.lastScore !== null && (
                    <div className="mt-2 text-sm">
                      {t("current_score")}{" "}
                      <span className="font-bold" style={{ color: (currentModule.lastScore ?? 0) >= 10 ? "var(--success)" : "var(--error)" }}>
                        {currentModule.lastScore}/20
                      </span>
                    </div>
                  )}
                </div>
                <Link
                  href={`/dashboard/module/${currentModule.module.code}`}
                  className="flex items-center gap-2 text-white px-5 py-2.5 rounded-xl text-sm font-medium flex-shrink-0"
                  style={{ background: "var(--primary)" }}
                >
                  <Target className="w-4 h-4" />
                  {t("continue")}
                </Link>
              </div>
            </div>
          )}

          {/* Row 3 — Liste modules */}
          <div
            className="border rounded-2xl overflow-hidden"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <div className="px-4 md:px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
              <div className="text-sm font-semibold">{t("all_modules")}</div>
              <Link
                href="/dashboard/track"
                className="text-xs flex items-center gap-1"
                style={{ color: "var(--primary)" }}
              >
                {t("view_full_track")} <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {progresses.length === 0 ? (
                <div className="px-4 md:px-6 py-8">
                  <EmptyState
                    title={t("no_modules")}
                    description={t("no_modules_subtitle")}
                    icon={<BookOpen className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
                  />
                </div>
              ) : (
                progresses.map((p: Progress, i: number) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-4 px-4 md:px-6 py-4 transition-colors"
                    style={{
                      opacity: p.status === "LOCKED" ? 0.5 : 1,
                      borderColor: "var(--border)",
                    }}
                  >
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{
                        background:
                          p.status === "COMPLETED" ? "rgba(16,185,129,0.15)"
                            : p.status === "FAILED" ? "rgba(239,68,68,0.15)"
                            : p.status === "IN_PROGRESS" || p.status === "AVAILABLE" ? "rgba(99,102,241,0.15)"
                            : "var(--surface-2)",
                        color:
                          p.status === "COMPLETED" ? "var(--success)"
                            : p.status === "FAILED" ? "var(--error)"
                            : p.status === "IN_PROGRESS" || p.status === "AVAILABLE" ? "var(--primary)"
                            : "var(--foreground-muted)",
                      }}
                    >
                      {i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono" style={{ color: "var(--foreground-muted)" }}>
                          {p.module.code}
                        </span>
                        <span className="font-medium text-sm truncate">{p.module.title}</span>
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                        {p.module.durationDays > 1 ? t("duration_days_plural", { count: p.module.durationDays }) : t("duration_days", { count: p.module.durationDays })} · {t("coef")} {p.module.gpaWeight}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      {p.lastScore !== null && (
                        <span
                          className="text-sm font-bold"
                          style={{ color: (p.lastScore ?? 0) >= 10 ? "var(--success)" : "var(--error)" }}
                        >
                          {p.lastScore}/20
                        </span>
                      )}
                      <ModuleStatusIcon status={p.status} />
                      {(p.status === "IN_PROGRESS" || p.status === "AVAILABLE" || p.status === "UNLOCKED") && (
                        <Link
                          href={`/dashboard/module/${p.module.code}`}
                          className="text-xs px-3 py-1.5 rounded-lg font-medium text-white"
                          style={{ background: "var(--primary)" }}
                        >
                          {t("open")}
                        </Link>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Alertes */}
          {(seriousness?.total ?? 100) < 60 && (
            <div
              className="border rounded-xl px-5 py-4 flex items-start gap-3"
              style={{
                background: "rgba(239,68,68,0.05)",
                borderColor: "rgba(239,68,68,0.2)",
              }}
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "var(--error)" }} />
              <div>
                <div className="text-sm font-medium" style={{ color: "var(--error)" }}>
                  {t("low_seriousness_title")}
                </div>
                <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  {t("low_seriousness_desc")}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

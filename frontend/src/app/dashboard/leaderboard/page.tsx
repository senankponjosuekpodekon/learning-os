import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import Link from "next/link"
import { Trophy, TrendingUp, Medal, Award, Star, ExternalLink } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

export const metadata = { title: "Leaderboard" }

type LeaderboardRow = {
  rank: number
  userId: string
  name: string
  gpa: number
  seriousness: number
  modulesCompleted: number
  isCurrentUser: boolean
}

export default async function LeaderboardPage() {
  const t = await getTranslations("leaderboard")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/dashboard/leaderboard", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    leaderboard: LeaderboardRow[]
    promo: { name: string } | null
  }
  const leaderboard = data.leaderboard
  const promoMember = data.promo

  const currentUserRank = leaderboard.find((r) => r.isCurrentUser)

  const rankStyle = (rank: number) => {
    if (rank === 1) return { icon: Trophy, color: "#F59E0B", bg: "rgba(245,158,11,0.1)" }
    if (rank === 2) return { icon: Medal, color: "#9CA3AF", bg: "rgba(156,163,175,0.1)" }
    if (rank === 3) return { icon: Medal, color: "#CD7C2F", bg: "rgba(205,124,47,0.1)" }
    return { icon: null, color: "var(--foreground-muted)", bg: "transparent" }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold flex items-center gap-3">
          <Trophy className="w-6 h-6" style={{ color: "#F59E0B" }} />
          {t("title")}
        </h1>
        {promoMember && (
          <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
            {promoMember.name}
          </p>
        )}
      </div>

      {!promoMember ? (
        <EmptyState
          title={t("empty_title")}
          description={t("empty_description")}
          icon={<Trophy className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
        />
      ) : (
        <>
          {/* Ta position */}
          {currentUserRank && (
            <div className="border rounded-2xl p-5 mb-6 flex items-center gap-4"
              style={{ background: "rgba(99,102,241,0.06)", borderColor: "rgba(99,102,241,0.2)" }}>
              <div className="text-3xl font-black" style={{ color: "var(--primary)" }}>
                #{currentUserRank.rank}
              </div>
              <div>
                <div className="text-sm font-semibold">{t("your_position")}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  GPA {currentUserRank.gpa.toFixed(1)}/20 · Sérieux {currentUserRank.seriousness}/100
                </div>
              </div>
              <div className="ml-auto">
                <TrendingUp className="w-5 h-5" style={{ color: "var(--primary)" }} />
              </div>
            </div>
          )}

          {/* Tableau classement */}
          <div className="overflow-x-auto"><div className="border rounded-2xl overflow-hidden min-w-[640px]"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            {/* En-têtes */}
            <div className="grid grid-cols-12 px-5 py-3 border-b text-xs font-semibold uppercase tracking-wider"
              style={{ borderColor: "var(--border)", color: "var(--foreground-muted)", background: "var(--surface-2)" }}>
              <div className="col-span-1">{t("rank")}</div>
              <div className="col-span-5">{t("learner")}</div>
              <div className="col-span-2 text-center">{t("gpa")}</div>
              <div className="col-span-2 text-center">{t("seriousness")}</div>
              <div className="col-span-2 text-center">{t("modules")}</div>
            </div>

            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {leaderboard.map((row) => {
                const { icon: RankIcon, color, bg } = rankStyle(row.rank)
                return (
                  <div
                    key={row.userId}
                    className="grid grid-cols-12 items-center px-5 py-3.5 transition-colors"
                    style={{
                      background: row.isCurrentUser ? "rgba(99,102,241,0.04)" : bg,
                      borderLeft: row.isCurrentUser ? "3px solid var(--primary)" : "3px solid transparent",
                    }}
                  >
                    {/* Rang */}
                    <div className="col-span-1">
                      {RankIcon ? (
                        <RankIcon className="w-4 h-4" style={{ color }} />
                      ) : (
                        <span className="text-sm font-medium" style={{ color }}>{row.rank}</span>
                      )}
                    </div>

                    {/* Nom */}
                    <div className="col-span-5 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ background: row.isCurrentUser ? "rgba(99,102,241,0.2)" : "var(--surface-2)", color: row.isCurrentUser ? "var(--primary)" : "var(--foreground-muted)" }}>
                        {(row.name?.[0] ?? "?").toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {row.name}
                          {row.isCurrentUser && (
                            <span className="ml-1.5 text-xs" style={{ color: "var(--primary)" }}>{t("you")}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* GPA */}
                    <div className="col-span-2 text-center">
                      <span className="text-sm font-bold" style={{
                        color: row.gpa >= 14 ? "var(--success)" : row.gpa >= 10 ? "var(--primary)" : "var(--foreground-muted)"
                      }}>
                        {row.gpa.toFixed(1)}
                      </span>
                    </div>

                    {/* Sérieux */}
                    <div className="col-span-2 text-center">
                      <span className="text-sm" style={{
                        color: row.seriousness >= 80 ? "var(--success)" : row.seriousness >= 60 ? "var(--warning)" : "var(--error)"
                      }}>
                        {row.seriousness}
                      </span>
                    </div>

                    {/* Modules */}
                    <div className="col-span-2 text-center">
                      <span className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                        {row.modulesCompleted}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          </div>

          {/* Légende */}
          <div className="mt-4 flex flex-wrap gap-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
            <div className="flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5" style={{ color: "#F59E0B" }} />
              {t("internship_access")}
            </div>
            <div className="flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5" style={{ color: "var(--success)" }} />
              {t("excellent_mention")}
            </div>
            <Link href="/dashboard/profile"
              className="ml-auto flex items-center gap-1 hover:underline"
              style={{ color: "var(--primary)" }}>
              {t("view_profile")} <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

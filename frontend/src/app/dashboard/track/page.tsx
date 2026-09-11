import { API_URL as apiUrl } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Trophy, BookOpen, Lock, CheckCircle, PlayCircle, AlertCircle, CheckCircle2, Clock, Star, ChevronRight } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

const statusConfig = {
  VALIDATED: { label: "Validé", color: "var(--success)", bg: "rgba(16,185,129,0.1)", icon: CheckCircle2 },
  COMPLETED: { label: "Validé", color: "var(--success)", bg: "rgba(16,185,129,0.1)", icon: CheckCircle2 },
  IN_PROGRESS: { label: "En cours", color: "var(--primary)", bg: "rgba(99,102,241,0.1)", icon: PlayCircle },
  SUBMITTED: { label: "Soumis", color: "var(--primary)", bg: "rgba(99,102,241,0.1)", icon: PlayCircle },
  UNLOCKED: { label: "Débloqué", color: "var(--warning)", bg: "rgba(245,158,11,0.1)", icon: Clock },
  AVAILABLE: { label: "Disponible", color: "var(--warning)", bg: "rgba(245,158,11,0.1)", icon: Clock },
  FAILED: { label: "Échoué", color: "var(--error)", bg: "rgba(239,68,68,0.1)", icon: Clock },
  LOCKED: { label: "Verrouillé", color: "var(--foreground-muted)", bg: "var(--surface-2)", icon: Lock },
}

const levelLabel: Record<string, string> = {
  BEGINNER: "Débutant",
  INTERMEDIATE: "Intermédiaire",
  ADVANCED: "Avancé",
}

type Enrollment = {
  track: {
    id: string
    name: string
    targetJob: string
    estimatedMonths: number
    domain: { name: string }
    levels: {
      id: string
      order: number
      name: string
      description: string | null
      modules: {
        id: string
        code: string
        title: string
        description: string
        level: string
        durationDays: number
        gpaWeight: number
        skills: { id: string; name: string }[]
        _count: { exercises: number }
      }[]
    }[]
  }
  gpa?: { currentGpa?: number } | null
  moduleProgresses: {
    id: string
    moduleId: string
    status: string
    lastScore: number | null
    deadline: string | null
  }[]
}

export default async function TrackPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/dashboard/track`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { enrollment: Enrollment | null }
  const enrollment = data.enrollment

  if (!enrollment) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState
          title="Tu n&apos;es inscrit à aucun parcours"
          description="Explore le catalogue et inscris-toi à un parcours pour commencer."
          icon={<BookOpen className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
          action={
            <Link href="/domains" className="inline-flex items-center gap-2 text-white px-5 py-3 rounded-xl text-sm font-medium"
              style={{ background: "var(--primary)" }}>
              Voir les parcours
            </Link>
          }
        />
      </div>
    )
  }

  const { track, moduleProgresses, gpa } = enrollment
  const progressMap = new Map(moduleProgresses.map((p) => [p.moduleId, p]))

  const totalModules = track.levels.flatMap((l) => l.modules).length
  const completedCount = moduleProgresses.filter((p) => p.status === "COMPLETED").length
  const progressPct = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      {/* Header parcours */}
      <div className="border rounded-2xl p-6 mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="text-xs font-medium mb-1" style={{ color: "var(--primary)" }}>
              {track.domain.name}
            </div>
            <h1 className="text-xl font-bold mb-1">{track.name}</h1>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Objectif : {track.targetJob} · {track.estimatedMonths} mois
            </p>
          </div>
          {gpa && (
            <div className="text-right">
              <div className="text-xs mb-0.5" style={{ color: "var(--foreground-muted)" }}>GPA actuel</div>
              <div className="text-2xl font-bold"
                style={{ color: (gpa.currentGpa ?? 0) >= 14 ? "var(--success)" : (gpa.currentGpa ?? 0) >= 10 ? "var(--warning)" : "var(--error)" }}>
                {gpa.currentGpa?.toFixed(1)}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${progressPct}%`, background: "var(--primary)" }} />
          </div>
          <div className="text-sm font-medium flex-shrink-0">
            {completedCount}/{totalModules} modules
            <span className="ml-1.5 text-xs" style={{ color: "var(--foreground-muted)" }}>({progressPct}%)</span>
          </div>
        </div>
      </div>

      {/* Niveaux */}
      <div className="space-y-8">
        {track.levels.map((level, levelIdx) => {
          const levelModules = level.modules
          const levelCompleted = levelModules.filter((m) => progressMap.get(m.id)?.status === "COMPLETED").length
          const levelUnlocked = levelIdx === 0 ||
            track.levels[levelIdx - 1]?.modules.every((m) => progressMap.get(m.id)?.status === "COMPLETED")

          return (
            <div key={level.id}>
              {/* Header niveau */}
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                  style={{
                    background: levelUnlocked ? "var(--primary)" : "var(--surface-2)",
                    color: levelUnlocked ? "white" : "var(--foreground-muted)",
                  }}
                >
                  {levelIdx + 1}
                </div>
                <div>
                  <h2 className="font-semibold">{level.name}</h2>
                  {level.description && (
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{level.description}</p>
                  )}
                </div>
                <div className="ml-auto text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {levelCompleted}/{levelModules.length} validés
                </div>
              </div>

              {/* Modules */}
              <div className="space-y-3 ml-4 pl-7 border-l" style={{ borderColor: "var(--border)" }}>
                {levelModules.map((mod) => {
                  const progress = progressMap.get(mod.id)
                  const status = progress?.status ?? "LOCKED"
                  const cfg = statusConfig[status as keyof typeof statusConfig] ?? statusConfig.LOCKED
                  const isClickable = status !== "LOCKED"

                  const Card = (
                    <div
                      className={`border rounded-2xl p-5 transition-all ${isClickable ? "hover:-translate-y-0.5 hover:border-indigo-500/40" : "opacity-60"}`}
                      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono px-2 py-0.5 rounded"
                            style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                            {mod.code}
                          </span>
                          <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                            {levelLabel[mod.level]}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full"
                          style={{ background: cfg.bg, color: cfg.color }}>
                          <cfg.icon className="w-3 h-3" />
                          {cfg.label}
                          {progress?.lastScore !== null && progress?.lastScore !== undefined && ` — ${progress.lastScore}/20`}
                        </div>
                      </div>

                      <h3 className="font-semibold mb-1 text-sm">{mod.title}</h3>
                      <p className="text-xs mb-3 leading-relaxed line-clamp-2" style={{ color: "var(--foreground-muted)" }}>
                        {mod.description}
                      </p>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-xs" style={{ color: "var(--foreground-muted)" }}>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />{mod.durationDays}j
                          </span>
                          <span>{mod._count.exercises} exercice{mod._count.exercises > 1 ? "s" : ""}</span>
                          {mod.gpaWeight > 1 && (
                            <span className="flex items-center gap-0.5" style={{ color: "var(--warning)" }}>
                              <Star className="w-3 h-3" />coef. {mod.gpaWeight}
                            </span>
                          )}
                        </div>
                        {isClickable && (
                          <ChevronRight className="w-4 h-4" style={{ color: "var(--primary)" }} />
                        )}
                      </div>

                      {/* Deadline si en cours */}
                      {status === "IN_PROGRESS" && progress?.deadline && (
                        <div className="mt-3 pt-3 border-t flex items-center gap-1.5 text-xs"
                          style={{ borderColor: "var(--border)", color: "var(--warning)" }}>
                          <Clock className="w-3.5 h-3.5" />
                          Deadline : {new Date(progress.deadline).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </div>
                      )}
                    </div>
                  )

                  return isClickable ? (
                    <Link key={mod.id} href={`/dashboard/module/${mod.code}`}>
                      {Card}
                    </Link>
                  ) : (
                    <div key={mod.id}>{Card}</div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

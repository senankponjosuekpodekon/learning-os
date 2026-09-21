import { Prisma } from "@prisma/client"
import { notFound } from "next/navigation"
import { db } from "@/lib/db"
import Link from "next/link"
import { CheckCircle2, Award, BookOpen, Star, Shield, ExternalLink } from "lucide-react"
import { CopyButton } from "@/components/copy-button"

export async function generateMetadata({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return { title: "Profil introuvable" }
  return { title: `${user.name ?? user.email} — Profil Learning OS` }
}

export default async function PublicProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params

  const userQuery = Prisma.validator<Prisma.UserFindUniqueArgs>()({
    where: { id: userId },
    include: {
      certificates: true,
      enrollments: {
        where: { isActive: true },
        include: {
          track: { include: { domain: true } },
          gpa: true,
          seriousnessScore: true,
          moduleProgresses: {
            where: { status: "COMPLETED" },
            include: { module: { include: { skills: true } } },
          },
        },
      },
    },
  })

  type UserWithRelations = Prisma.UserGetPayload<typeof userQuery>
  type ActiveEnrollment = UserWithRelations["enrollments"][number]
  type CompletedModule = ActiveEnrollment["moduleProgresses"][number]

  const user = await db.user.findUnique(userQuery)

  if (!user) notFound()

  const enrollment: ActiveEnrollment | null = user.enrollments[0] ?? null
  const gpa = enrollment?.gpa?.currentGpa ?? 0
  const seriousness = enrollment?.seriousnessScore?.total ?? 0
  const completedModules: CompletedModule[] = enrollment?.moduleProgresses ?? []
  const allSkills: string[] = completedModules.flatMap((moduleProgress) => moduleProgress.module.skills.map((skill) => skill.name))
  const uniqueSkills = Array.from(new Set(allSkills))
  const certificateTrackIds = Array.from(
    new Set(
      user.certificates
        .map((certificate) => certificate.trackId)
        .filter((trackId): trackId is string => Boolean(trackId)),
    ),
  )
  const certificateTracks = certificateTrackIds.length
    ? await db.track.findMany({ where: { id: { in: certificateTrackIds } }, select: { id: true, name: true } })
    : []
  const trackById = new Map(certificateTracks.map((track) => [track.id, track]))

  const gpaColor = gpa >= 16 ? "var(--success)" : gpa >= 12 ? "var(--primary)" : gpa >= 10 ? "var(--warning)" : "var(--error)"

  return (
    <div className="min-h-screen py-8 md:py-12 px-4 md:px-6" style={{ background: "var(--background)" }}>
      <div className="max-w-2xl mx-auto space-y-6">

        {/* Header profil */}
        <div className="border rounded-2xl p-5 md:p-8 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center text-3xl font-bold"
            style={{ background: "rgba(99,102,241,0.15)", color: "var(--primary)" }}>
            {(user.firstName?.[0] ?? user.name?.[0] ?? "?").toUpperCase()}
          </div>
          <h1 className="text-2xl font-bold mb-1">
            {user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.name ?? "Apprenant"}
          </h1>
          {user.currentJob && (
            <p className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>{user.currentJob}</p>
          )}
          {user.city && (
            <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>📍 {user.city}</p>
          )}
          {enrollment && (
            <div className="mt-4 inline-flex items-center gap-2 text-sm px-4 py-2 rounded-full"
              style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
              <BookOpen className="w-4 h-4" />
              {enrollment.track.name} · {enrollment.track.domain.name}
            </div>
          )}
        </div>

        {/* Scores */}
        {enrollment && (
          <div className="grid grid-cols-2 gap-3 md:gap-4">
            <div className="border rounded-2xl p-4 md:p-6 text-center"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-4xl font-bold mb-1" style={{ color: gpaColor }}>
                {gpa.toFixed(1)}
              </div>
              <div className="text-sm font-medium">GPA / 20</div>
              <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>
                {completedModules.length} module{completedModules.length > 1 ? "s" : ""} validé{completedModules.length > 1 ? "s" : ""}
              </div>
            </div>
            <div className="border rounded-2xl p-4 md:p-6 text-center"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-4xl font-bold mb-1" style={{ color: seriousness >= 80 ? "var(--success)" : seriousness >= 60 ? "var(--warning)" : "var(--error)" }}>
                {seriousness}
              </div>
              <div className="text-sm font-medium">Score sérieux</div>
              <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>/ 100</div>
            </div>
          </div>
        )}

        {/* Compétences acquises */}
        {uniqueSkills.length > 0 && (
          <div className="border rounded-2xl p-4 md:p-6"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h2 className="font-semibold mb-4 flex items-center gap-2">
              <Star className="w-4 h-4" style={{ color: "var(--primary)" }} />
              Compétences acquises
            </h2>
            <div className="flex flex-wrap gap-2">
              {uniqueSkills.map((skill) => (
                <span key={skill}
                  className="text-xs px-3 py-1.5 rounded-full border flex items-center gap-1"
                  style={{ borderColor: "rgba(16,185,129,0.3)", background: "rgba(16,185,129,0.06)", color: "var(--success)" }}>
                  <CheckCircle2 className="w-3 h-3" /> {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Modules complétés */}
        {completedModules.length > 0 && (
          <div className="border rounded-2xl overflow-hidden"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="px-4 md:px-6 py-4 border-b font-semibold flex items-center gap-2"
              style={{ borderColor: "var(--border)" }}>
              <BookOpen className="w-4 h-4" style={{ color: "var(--primary)" }} />
              Modules validés
            </div>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {completedModules.map((mp) => (
                <div key={mp.id} className="flex items-center justify-between px-4 md:px-6 py-3">
                  <div>
                    <div className="text-sm font-medium">{mp.module.title}</div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                      {mp.module.code}
                    </div>
                  </div>
                  {mp.lastScore !== null && (
                    <span
                      className="text-sm font-bold"
                      style={{
                        color: (mp.lastScore ?? 0) >= 14 ? "var(--success)" : (mp.lastScore ?? 0) >= 10 ? "var(--primary)" : "var(--warning)",
                      }}
                    >
                      {mp.lastScore}/20
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Certificats */}
        {user.certificates.length > 0 && (
          <div className="border rounded-2xl p-4 md:p-6"
            style={{ background: "rgba(99,102,241,0.04)", borderColor: "rgba(99,102,241,0.2)" }}>
            <h2 className="font-semibold mb-4 flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: "var(--primary)" }} />
              Certificats
            </h2>
            <div className="space-y-3">
              {user.certificates.map((cert) => {
                const certificateTrack = cert.trackId ? trackById.get(cert.trackId) : null
                return (
                  <div key={cert.id} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">{certificateTrack?.name ?? "Parcours validé"}</div>
                        <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                          GPA final : {cert.finalGpa.toFixed(1)}/20 · Émis le {new Date(cert.issuedAt).toLocaleDateString("fr-FR")}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={cert.certificateUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border transition-colors hover:opacity-80"
                          style={{ borderColor: "var(--primary)", color: "var(--primary)" }}
                        >
                          <ExternalLink className="w-3 h-3" /> PDF
                        </a>
                        <Link
                          href={`/verify/${cert.verificationCode}`}
                          target="_blank"
                          className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border transition-colors hover:opacity-80"
                          style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
                        >
                          <Shield className="w-3 h-3" /> Vérifier
                        </Link>
                        <CopyButton value={cert.verificationCode} />
                      </div>
                    </div>
                    <div className="text-[11px]" style={{ color: "var(--foreground-muted)" }}>
                      Code : <span className="font-mono">{cert.verificationCode}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Badge vérification */}
        <div className="flex items-center gap-3 text-xs px-5 py-3 rounded-xl"
          style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
          <Shield className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
          Profil vérifié par Learning OS — données issues de la plateforme en temps réel
        </div>

        <div className="text-center">
          <Link href="/" className="text-xs" style={{ color: "var(--foreground-muted)" }}>
            learning-os.io
          </Link>
        </div>
      </div>
    </div>
  )
}

import { Prisma } from "@prisma/client"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Award, Download, TrendingUp, CheckCircle2, Star, Calendar, ExternalLink } from "lucide-react"
import { CopyButton } from "@/components/copy-button"

export default async function ProfilePage() {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const userQuery = Prisma.validator<Prisma.UserFindUniqueArgs>()({
    where: { id: session.user.id },
    include: {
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
        take: 1,
      },
      certificates: {
        orderBy: { issuedAt: "desc" },
      },
      submissions: {
        where: { status: "PASSED" },
        include: { module: true },
        orderBy: { submittedAt: "desc" },
      },
      promoMembers: {
        include: { promo: { include: { track: true } } },
        take: 1,
      },
    },
  })

  type UserWithRelations = Prisma.UserGetPayload<typeof userQuery>
  type ActiveEnrollment = UserWithRelations["enrollments"][number]
  type CompletedModule = ActiveEnrollment["moduleProgresses"][number]

  const user = await db.user.findUnique(userQuery)

  if (!user) redirect("/auth/login")

  const enrollment: ActiveEnrollment | null = user.enrollments[0] ?? null
  const gpa = enrollment?.gpa?.currentGpa ?? 0
  const seriousness = enrollment?.seriousnessScore?.total ?? 100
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
  const latestCertificate = user.certificates[0]
  const latestVerifyUrl = latestCertificate
    ? `${process.env.NEXT_PUBLIC_APP_URL ?? "https://learning-os.com"}/verify/${latestCertificate.verificationCode}`
    : null

  const initials = user.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  const memberSinceDate = user.createdAt ? new Date(user.createdAt) : new Date("2026-01-01")
  const memberSince = memberSinceDate.toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  })

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">Mon profil</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Colonne gauche — identité */}
        <div className="space-y-4">
          {/* Avatar + infos */}
          <div className="border rounded-2xl p-6 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div
              className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center text-2xl font-bold text-white"
              style={{ background: "var(--primary)" }}
            >
              {initials}
            </div>
            <h2 className="font-bold text-lg mb-0.5">{user.name ?? "—"}</h2>
            <div className="text-sm mb-1" style={{ color: "var(--foreground-muted)" }}>{user.email}</div>
            {user.currentJob && (
              <div className="text-xs px-3 py-1 rounded-full inline-block mt-2"
                style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                {user.currentJob}
              </div>
            )}
            <div className="flex items-center justify-center gap-1 mt-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
              <Calendar className="w-3.5 h-3.5" />
              Membre depuis {memberSince}
            </div>
            <Link href={`/profil/${session.user.id}`} target="_blank" className="mt-3 flex items-center justify-center gap-1.5 text-xs w-full py-2 rounded-lg border transition-colors hover:opacity-80" style={{ borderColor: "var(--primary)", color: "var(--primary)" }}>
              <ExternalLink className="w-3.5 h-3.5" />
              Voir mon profil public
            </Link>
          </div>

          {/* Spotlight certificat */}
          {latestCertificate && latestVerifyUrl && (
            <div
              className="border rounded-2xl p-5"
              style={{
                background: "linear-gradient(135deg, #1b1b3a, #0f1c31)",
                borderColor: "rgba(99,102,241,0.6)",
                boxShadow: "0 15px 40px rgba(15,23,42,0.45)",
              }}
            >
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <div className="text-xs uppercase tracking-wide" style={{ color: "rgba(226,232,240,0.8)" }}>Partage officiel</div>
                  <h3 className="text-base font-semibold" style={{ color: "#fff" }}>Ton certificat est prêt à être vérifié</h3>
                </div>
                <span
                  className="text-[11px] font-mono px-2 py-1 rounded-lg"
                  style={{ background: "rgba(255,255,255,0.15)", color: "var(--primary)", border: "1px solid rgba(99,102,241,0.6)" }}
                >
                  {latestCertificate.verificationCode}
                </span>
              </div>
              <p className="text-sm" style={{ color: "rgba(226,232,240,0.7)" }}>
                Partage directement le lien public avec les recruteurs ou ton équipe RH.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <div className="text-xs break-all" style={{ color: "rgba(226,232,240,0.85)" }}>{latestVerifyUrl}</div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/verify/${latestCertificate.verificationCode}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
                    style={{ background: "var(--primary)", color: "white" }}
                  >
                    <ExternalLink className="w-3 h-3" /> Ouvrir la page publique
                  </Link>
                  <CopyButton value={latestVerifyUrl} size="md" />
                </div>
              </div>
            </div>
          )}

          {/* Scores */}
          <div className="border rounded-2xl p-5 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">GPA</div>
              <div className="text-lg font-bold"
                style={{ color: gpa >= 14 ? "var(--success)" : gpa >= 10 ? "var(--warning)" : "var(--error)" }}>
                {gpa.toFixed(1)}<span className="text-xs font-normal" style={{ color: "var(--foreground-muted)" }}>/20</span>
              </div>
            </div>
            <div className="h-px" style={{ background: "var(--border)" }} />
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Score de sérieux</div>
              <div className="text-lg font-bold"
                style={{ color: seriousness >= 80 ? "var(--success)" : seriousness >= 60 ? "var(--warning)" : "var(--error)" }}>
                {seriousness}<span className="text-xs font-normal" style={{ color: "var(--foreground-muted)" }}>/100</span>
              </div>
            </div>
            <div className="h-px" style={{ background: "var(--border)" }} />
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Modules validés</div>
              <div className="text-lg font-bold">{completedModules.length}</div>
            </div>
            <div className="h-px" style={{ background: "var(--border)" }} />
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Soumissions réussies</div>
              <div className="text-lg font-bold">{user.submissions.length}</div>
            </div>
          </div>

          {/* Certificats */}
          {user.certificates.length > 0 && (
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center gap-2 mb-3 text-sm font-semibold">
                <Award className="w-4 h-4" style={{ color: "var(--warning)" }} />
                Certificats
              </div>
              <div className="space-y-3">
                {user.certificates.map((cert) => {
                  const certificateTrack = cert.trackId ? trackById.get(cert.trackId) : null
                  return (
                    <div key={cert.id} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-medium">{certificateTrack?.name ?? "Parcours validé"}</div>
                          <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                            GPA final : {cert.finalGpa.toFixed(1)} · {new Date(cert.issuedAt).toLocaleDateString("fr-FR")}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={cert.certificateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg text-white"
                            style={{ background: "var(--primary)" }}
                          >
                            <Download className="w-3 h-3" /> PDF
                          </a>
                          <Link
                            href={`/verify/${cert.verificationCode}`}
                            target="_blank"
                            className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border"
                            style={{ borderColor: "var(--border)", color: "var(--primary)" }}
                          >
                            <ExternalLink className="w-3 h-3" /> Vérifier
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
        </div>

        {/* Colonne droite — compétences + parcours */}
        <div className="lg:col-span-2 space-y-4">
          {/* Parcours en cours */}
          {enrollment && (
            <div className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" style={{ color: "var(--primary)" }} />
                  Parcours en cours
                </div>
                <Link href="/dashboard/track" className="text-xs" style={{ color: "var(--primary)" }}>
                  Voir →
                </Link>
              </div>
              <div className="font-bold mb-1">{enrollment.track.name}</div>
              <div className="text-sm mb-3" style={{ color: "var(--foreground-muted)" }}>
                {enrollment.track.domain.name} · Objectif : {enrollment.track.targetJob}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${enrollment.track.estimatedMonths > 0 ? Math.min((completedModules.length / 6) * 100, 100) : 0}%`,
                      background: "var(--primary)",
                    }}
                  />
                </div>
                <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {completedModules.length} module{completedModules.length > 1 ? "s" : ""} validé{completedModules.length > 1 ? "s" : ""}
                </span>
              </div>
              {gpa >= 14 && (
                <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: "var(--success)" }}>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  GPA suffisant pour la certification
                </div>
              )}
            </div>
          )}

          {/* Compétences acquises */}
          <div className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Star className="w-4 h-4" style={{ color: "var(--warning)" }} />
              Compétences acquises ({uniqueSkills.length})
            </div>
            {uniqueSkills.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                Valide tes premiers modules pour voir tes compétences apparaître ici.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {uniqueSkills.map((skill) => (
                  <span
                    key={skill}
                    className="text-xs px-3 py-1.5 rounded-full border flex items-center gap-1.5"
                    style={{ borderColor: "rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.08)", color: "var(--primary)" }}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Modules complétés */}
          {completedModules.length > 0 && (
            <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="px-5 py-4 border-b text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
                Modules complétés
              </div>
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {completedModules.map((p) => (
                  <div key={p.id} className="flex items-center gap-4 px-5 py-3">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{p.module.title}</div>
                      <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{p.module.code}</div>
                    </div>
                    {p.lastScore !== null && (
                      <div className="text-sm font-bold flex-shrink-0"
                        style={{ color: p.lastScore >= 14 ? "var(--success)" : "var(--warning)" }}>
                        {p.lastScore}/20
                      </div>
                    )}
                    {p.completedAt && (
                      <div className="text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                        {new Date(p.completedAt).toLocaleDateString("fr-FR")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Générer certificat si éligible */}
          {enrollment && gpa >= enrollment.track.minGpaForCert && user.certificates.length === 0 && (
            <div className="border rounded-2xl p-6 text-center"
              style={{ background: "rgba(16,185,129,0.05)", borderColor: "rgba(16,185,129,0.2)" }}>
              <Award className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--success)" }} />
              <h3 className="font-bold mb-2">Tu es éligible à la certification !</h3>
              <p className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>
                Ton GPA de {gpa.toFixed(1)} dépasse le seuil requis de {enrollment?.track.minGpaForCert}.
              </p>
              <div className="flex flex-col md:flex-row gap-3 justify-center">
                <Link
                  href="/api/certificate/generate"
                  className="inline-flex items-center gap-2 text-white text-sm font-medium px-5 py-2.5 rounded-xl"
                  style={{ background: "var(--success)" }}
                >
                  <Download className="w-4 h-4" /> Générer mon certificat
                </Link>
                <Link
                  href="/verify/"
                  className="inline-flex items-center gap-2 text-sm font-medium px-5 py-2.5 rounded-xl border"
                  style={{ borderColor: "var(--border)", color: "var(--primary)" }}
                >
                  <ExternalLink className="w-4 h-4" /> Voir vérification publique
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

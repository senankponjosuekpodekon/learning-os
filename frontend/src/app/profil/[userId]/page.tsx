import { getTranslations, getLocale } from "next-intl/server"
import { apiFetch } from "@/lib/api"
import { notFound } from "next/navigation"
import Link from "next/link"
import { CheckCircle2, Award, BookOpen, Star, Shield, ExternalLink } from "lucide-react"
import { CopyButton } from "@/components/copy-button"

type PublicProfile = {
  id: string
  email: string
  name: string | null
  firstName: string | null
  lastName: string | null
  currentJob: string | null
  city: string | null
  certificates: {
    id: string
    trackId: string
    finalGpa: number
    issuedAt: string
    certificateUrl: string
    verificationCode: string
  }[]
  enrollments: {
    track: { name: string; domain: { name: string } }
    gpa: { currentGpa: number } | null
    seriousnessScore: { total: number } | null
    moduleProgresses: {
      id: string
      lastScore: number | null
      module: { title: string; code: string; skills: { name: string }[] }
    }[]
  }[]
}

export async function generateMetadata({ params }: { params: Promise<{ userId: string }> }) {
  const t = await getTranslations("public_profile")
  const { userId } = await params
  const res = await apiFetch(`/api/public/profile/${userId}`, { cache: "no-store" })
  if (!res.ok) return { title: t("not_found_title") }
  const data = (await res.json()) as { user: PublicProfile }
  const name = data.user.name ?? data.user.email ?? t("learner_fallback")
  const enrollment = data.user.enrollments[0]
  const trackName = enrollment?.track.name ?? ""
  const gpa = enrollment?.gpa?.currentGpa ?? 0
  const description = trackName
    ? t("metadata_description_with_track", { name, track: trackName, gpa: gpa.toFixed(1) })
    : t("metadata_description_without_track", { name })
  return {
    title: t("metadata_title", { name }),
    description,
  }
}

export default async function PublicProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const t = await getTranslations("public_profile")
  const locale = await getLocale()
  const { userId } = await params

  const res = await apiFetch(`/api/public/profile/${userId}`, { cache: "no-store" })
  if (!res.ok) notFound()
  const data = (await res.json()) as { user: PublicProfile }
  const user = data.user

  const enrollment = user.enrollments[0] ?? null
  const gpa = enrollment?.gpa?.currentGpa ?? 0
  const seriousness = enrollment?.seriousnessScore?.total ?? 0
  const completedModules = enrollment?.moduleProgresses ?? []
  const allSkills = completedModules.flatMap((mp) => mp.module.skills.map((skill) => skill.name))
  const uniqueSkills = Array.from(new Set(allSkills))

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
            {user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.name ?? t("learner_fallback")}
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
              <div className="text-sm font-medium">{t("gpa")}</div>
              <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>
                {t("modules_validated", { count: completedModules.length })}
              </div>
            </div>
            <div className="border rounded-2xl p-4 md:p-6 text-center"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-4xl font-bold mb-1" style={{ color: seriousness >= 80 ? "var(--success)" : seriousness >= 60 ? "var(--warning)" : "var(--error)" }}>
                {seriousness}
              </div>
              <div className="text-sm font-medium">{t("seriousness_score")}</div>
              <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>{t("out_of")}</div>
            </div>
          </div>
        )}

        {/* Compétences acquises */}
        {uniqueSkills.length > 0 && (
          <div className="border rounded-2xl p-4 md:p-6"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h2 className="font-semibold mb-4 flex items-center gap-2">
              <Star className="w-4 h-4" style={{ color: "var(--primary)" }} />
              {t("skills")}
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
              {t("modules")}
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
              {t("certificates")}
            </h2>
            <div className="space-y-3">
              {user.certificates.map((cert) => (
                <div key={cert.id} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium">{t("track_completed")}</div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                        {t("final_gpa", { gpa: cert.finalGpa.toFixed(1) })} · {t("issued_on", { date: new Date(cert.issuedAt).toLocaleDateString(locale) })}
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
                        <ExternalLink className="w-3 h-3" /> {t("pdf")}
                      </a>
                      <Link
                        href={`/verify/${cert.verificationCode}`}
                        target="_blank"
                        className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border transition-colors hover:opacity-80"
                        style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
                      >
                        <Shield className="w-3 h-3" /> {t("verify")}
                      </Link>
                      <CopyButton value={cert.verificationCode} />
                    </div>
                  </div>
                  <div className="text-[11px]" style={{ color: "var(--foreground-muted)" }}>
                    {t("code")} <span className="font-mono">{cert.verificationCode}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Badge vérification */}
        <div className="flex items-center gap-3 text-xs px-5 py-3 rounded-xl"
          style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
          <Shield className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
          {t("verified_badge")}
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

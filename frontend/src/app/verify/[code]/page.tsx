import { getTranslations, getLocale } from "next-intl/server"
import { apiFetch } from "@/lib/api"
import { notFound } from "next/navigation"
import { CheckCircle2, AlertTriangle, ArrowLeft, ExternalLink, FileDown } from "lucide-react"
import Link from "next/link"
import { CopyButton } from "@/components/copy-button"
import { ArtifactProofList } from "@/components/ArtifactProofList"

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3002"

type VerifyData = {
  certificate: {
    verificationCode: string
    issuedAt: string
    finalGpa: number
  }
  holder: { name: string | null } | null
  track: { name: string; targetJob: string } | null
  artifacts: {
    id: string
    title: string
    version: number
    metadata: { projectCode?: string; fileCount?: number } | null
    updatedAt: string
  }[]
}

export default async function VerifyCertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const t = await getTranslations("verify")
  const locale = await getLocale()
  const { code } = await params

  const res = await apiFetch(`/api/certificate/verify/${code}`, { cache: "no-store" })
  if (!res.ok) notFound()
  const data = (await res.json()) as VerifyData
  const certificate = data.certificate

  const verifyUrl = `${appUrl}/verify/${certificate.verificationCode}`

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm" style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-4 h-4" /> {t("back_to_site")}
        </Link>
        <section className="mt-6 border rounded-3xl p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="w-6 h-6" style={{ color: "var(--success)" }} />
            <div>
              <p className="text-xs uppercase tracking-[0.3em]" style={{ color: "var(--primary)" }}>
                {t("eyebrow")}
              </p>
              <h1 className="text-2xl font-bold">{t("title")}</h1>
            </div>
          </div>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("description", { holder: data.holder?.name ?? t("learner_fallback"), track: data.track?.name ?? t("track_fallback") })}
          </p>
          <dl className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>{t("verification_code")}</dt>
              <dd className="font-semibold flex items-center gap-2">
                <span className="font-mono text-base">{certificate.verificationCode}</span>
                <CopyButton value={certificate.verificationCode} />
              </dd>
            </div>
            {data.track && (
              <div>
                <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>{t("target_job")}</dt>
                <dd className="font-semibold">{data.track.targetJob}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>{t("date")}</dt>
              <dd className="font-semibold">{new Date(certificate.issuedAt).toLocaleDateString(locale)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>{t("score")}</dt>
              <dd className="font-semibold">{Math.round((certificate.finalGpa / 20) * 100)} / 100</dd>
            </div>
          </dl>
        </section>
        <ArtifactProofList code={certificate.verificationCode} artifacts={data.artifacts ?? []} />
        <section className="mt-6 border rounded-3xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div>
            <p className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>{t("public_link")}</p>
            <div className="mt-2 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <span className="text-sm break-all" style={{ color: "var(--foreground-muted)" }}>{verifyUrl}</span>
              <div className="flex items-center gap-2">
                <Link
                  href={verifyUrl}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs px-3 py-2 rounded-lg border"
                  style={{ borderColor: "var(--border)", color: "var(--primary)" }}
                >
                  <ExternalLink className="w-3 h-3" /> {t("open")}
                </Link>
                <Link
                  href={`/api/certificate/${code}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs px-3 py-2 rounded-lg border"
                  style={{ borderColor: "var(--border)", color: "var(--primary)" }}
                >
                  <FileDown className="w-3 h-3" /> {t("download_pdf")}
                </Link>
                <CopyButton value={verifyUrl} size="md" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5" style={{ color: "var(--warning)" }} />
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("warning")}
            </p>
          </div>
        </section>
      </div>
    </div>
  )
}

import { notFound } from "next/navigation"
import { CheckCircle2, AlertTriangle, ArrowLeft, ExternalLink } from "lucide-react"
import Link from "next/link"
import { CopyButton } from "@/components/copy-button"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"
const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3002"

type VerifyData = {
  certificate: {
    verificationCode: string
    issuedAt: string
    finalGpa: number
  }
  holder: { name: string | null } | null
  track: { name: string; targetJob: string } | null
}

export default async function VerifyCertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params

  const res = await fetch(`${apiUrl}/api/certificate/verify/${code}`, { cache: "no-store" })
  if (!res.ok) notFound()
  const data = (await res.json()) as VerifyData
  const certificate = data.certificate

  const verifyUrl = `${appUrl}/verify/${certificate.verificationCode}`

  return (
    <main className="min-h-screen" style={{ background: "var(--background)" }}>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm" style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-4 h-4" /> Retour au site
        </Link>
        <section className="mt-6 border rounded-3xl p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3 mb-4">
            <CheckCircle2 className="w-6 h-6" style={{ color: "var(--success)" }} />
            <div>
              <p className="text-xs uppercase tracking-[0.3em]" style={{ color: "var(--primary)" }}>
                Certificat Learning OS
              </p>
              <h1 className="text-2xl font-bold">Vérification officielle</h1>
            </div>
          </div>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Ce certificat atteste que {data.holder?.name ?? "Un apprenant"} a complété le parcours {data.track?.name ?? "Learning OS"}.
          </p>
          <dl className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Code de vérification</dt>
              <dd className="font-semibold flex items-center gap-2">
                <span className="font-mono text-base">{certificate.verificationCode}</span>
                <CopyButton value={certificate.verificationCode} />
              </dd>
            </div>
            {data.track && (
              <div>
                <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Cible métier</dt>
                <dd className="font-semibold">{data.track.targetJob}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Date</dt>
              <dd className="font-semibold">{new Date(certificate.issuedAt).toLocaleDateString("fr-FR")}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Score</dt>
              <dd className="font-semibold">{Math.round((certificate.finalGpa / 20) * 100)} / 100</dd>
            </div>
          </dl>
        </section>
        <section className="mt-6 border rounded-3xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div>
            <p className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Lien public</p>
            <div className="mt-2 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <span className="text-sm break-all" style={{ color: "var(--foreground-muted)" }}>{verifyUrl}</span>
              <div className="flex items-center gap-2">
                <Link
                  href={verifyUrl}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs px-3 py-2 rounded-lg border"
                  style={{ borderColor: "var(--border)", color: "var(--primary)" }}
                >
                  <ExternalLink className="w-3 h-3" /> Ouvrir
                </Link>
                <CopyButton value={verifyUrl} size="md" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5" style={{ color: "var(--warning)" }} />
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Pour vérifier manuellement ou signaler un abus, contactez support@learning-os.com en indiquant le code certificat.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

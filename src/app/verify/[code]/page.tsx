import { db } from "@/lib/db"
import { notFound } from "next/navigation"
import { CheckCircle2, AlertTriangle, ArrowLeft } from "lucide-react"
import Link from "next/link"

export default async function VerifyCertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params

  const certificate = await db.certificate.findUnique({
    where: { verificationCode: code.toUpperCase() },
  })

  if (!certificate) {
    notFound()
  }

  const [holder, track] = await Promise.all([
    db.user.findUnique({ where: { id: certificate.userId }, select: { name: true } }),
    db.track.findUnique({ where: { id: certificate.trackId }, select: { name: true, targetJob: true } }),
  ])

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
            Ce certificat atteste que {holder?.name ?? "Un apprenant"} a complété le parcours {track?.name ?? "Learning OS"}.
          </p>
          <dl className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Code de vérification</dt>
              <dd className="font-semibold">{certificate.verificationCode}</dd>
            </div>
            {track && (
              <div>
                <dt className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>Cible métier</dt>
                <dd className="font-semibold">{track.targetJob}</dd>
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
        <section className="mt-6 border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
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

import type { Metadata } from "next"
import { Mail, MapPin, Clock } from "lucide-react"

export const metadata: Metadata = {
  title: "Contact",
  description: "Contactez l'équipe Learning OS pour toute question, partenariat ou support.",
}

export default function ContactPage() {
  return (
    <main className="min-h-screen py-16 px-6" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold mb-4">Contactez-nous</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Une question sur un parcours, un partenariat ou un problème technique ? Notre équipe vous répond sous 24h ouvrées.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-12">
          <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <Mail className="w-5 h-5 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <div className="text-sm font-medium mb-1">Email</div>
            <a href="mailto:contact@learning-os.com" className="text-sm" style={{ color: "var(--primary)" }}>
              contact@learning-os.com
            </a>
          </div>
          <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <MapPin className="w-5 h-5 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <div className="text-sm font-medium mb-1">Adresse</div>
            <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              22 rue de la Révolution Numérique<br />75002 Paris, France
            </div>
          </div>
          <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <Clock className="w-5 h-5 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <div className="text-sm font-medium mb-1">Horaires</div>
            <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Lun — Ven<br />9h00 – 18h00 CET
            </div>
          </div>
        </div>

        <div className="border rounded-2xl p-6 md:p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <h2 className="text-lg font-semibold mb-6">Envoyer un message</h2>
          <form
            action="mailto:contact@learning-os.com"
            method="post"
            encType="text/plain"
            className="space-y-4"
          >
            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-1.5">Nom</label>
              <input
                id="name"
                name="name"
                type="text"
                required
                className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--foreground)" }}
              />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1.5">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--foreground)" }}
              />
            </div>
            <div>
              <label htmlFor="message" className="block text-sm font-medium mb-1.5">Message</label>
              <textarea
                id="message"
                name="message"
                rows={5}
                required
                className="w-full rounded-xl px-4 py-3 text-sm outline-none resize-none"
                style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--foreground)" }}
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90"
              style={{ background: "var(--primary)" }}
            >
              Envoyer par email
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}

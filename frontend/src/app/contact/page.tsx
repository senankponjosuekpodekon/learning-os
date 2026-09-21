import { getTranslations } from "next-intl/server"
import { Mail, MapPin, Clock } from "lucide-react"

export async function generateMetadata() {
  const t = await getTranslations("contact_page")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
  }
}

export default async function ContactPage() {
  const t = await getTranslations("contact_page")
  return (
    <main className="min-h-screen py-16 px-6" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold mb-4">{t("title")}</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mb-12">
          <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <Mail className="w-5 h-5 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <div className="text-sm font-medium mb-1">{t("email")}</div>
            <a href="mailto:contact@learning-os.com" className="text-sm" style={{ color: "var(--primary)" }}>
              contact@learning-os.com
            </a>
          </div>
          <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <MapPin className="w-5 h-5 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <div className="text-sm font-medium mb-1">{t("address")}</div>
            <div className="text-sm" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("address_value") }} />
          </div>
          <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <Clock className="w-5 h-5 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <div className="text-sm font-medium mb-1">{t("hours")}</div>
            <div className="text-sm" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("hours_value") }} />
          </div>
        </div>

        <div className="border rounded-2xl p-6 md:p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <h2 className="text-lg font-semibold mb-6">{t("form_title")}</h2>
          <form
            action="mailto:contact@learning-os.com"
            method="post"
            encType="text/plain"
            className="space-y-4"
          >
            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-1.5">{t("name_label")}</label>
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
              <label htmlFor="email" className="block text-sm font-medium mb-1.5">{t("email_label")}</label>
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
              <label htmlFor="message" className="block text-sm font-medium mb-1.5">{t("message_label")}</label>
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
              {t("submit")}
            </button>
          </form>
        </div>
      </div>
    </main>
  )
}

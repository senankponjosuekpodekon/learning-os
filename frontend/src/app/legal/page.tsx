import { getTranslations } from "next-intl/server"

export async function generateMetadata() {
  const t = await getTranslations("legal_page")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
  }
}

export default async function LegalPage() {
  const t = await getTranslations("legal_page")
  return (
    <main className="mx-auto max-w-3xl px-6 py-16" style={{ color: "var(--foreground)" }}>
      <h1 className="text-3xl font-bold mb-8">{t("title")}</h1>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("editor")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("editor_text") }} />
        <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("headquarters") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("publisher")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("publisher_text") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("hosting")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("hosting_text") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("intellectual_property")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("intellectual_property_text") }} />
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-3">{t("privacy")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("privacy_text") }} />
      </section>
    </main>
  )
}

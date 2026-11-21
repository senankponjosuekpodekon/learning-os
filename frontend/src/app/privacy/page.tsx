import { getTranslations, getLocale } from "next-intl/server"

export async function generateMetadata() {
  const t = await getTranslations("privacy_page")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
  }
}

export default async function PrivacyPage() {
  const t = await getTranslations("privacy_page")
  const locale = await getLocale()
  return (
    <main className="mx-auto max-w-3xl px-6 py-16" style={{ color: "var(--foreground)" }}>
      <h1 className="text-3xl font-bold mb-8">{t("title")}</h1>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("who")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("who_text") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("collected")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("collected_text") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("usage")}</h2>
        <ul className="list-disc list-inside text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("usage_list") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("cookies")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("cookies_text") }} />
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">{t("rights")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("rights_text") }} />
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-3">{t("changes")}</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }} dangerouslySetInnerHTML={{ __html: t("changes_text", { date: new Date().toLocaleDateString(locale) }) }} />
      </section>
    </main>
  )
}

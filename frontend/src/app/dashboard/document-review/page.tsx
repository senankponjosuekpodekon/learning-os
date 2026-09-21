import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import DocumentReviewClient from "./DocumentReviewClient"

export async function generateMetadata() {
  const t = await getTranslations("document_review")
  return { title: t("metadata_title") }
}

export default async function DocumentReviewPage() {
  const t = await getTranslations("document_review")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  return (
    <main className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {t("subtitle")}
      </p>
      <DocumentReviewClient />
    </main>
  )
}

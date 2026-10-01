import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import OnboardingWizard from "./OnboardingWizard"

export async function generateMetadata() {
  const t = await getTranslations("onboarding")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
    openGraph: {
      title: t("og_title"),
      description: t("og_description"),
      type: "website",
      locale: "fr_FR",
      url: "https://learning-os.com/onboarding",
    },
  }
}

export default async function OnboardingPage() {
  // Garde serveur : le wizard appelle des API authentifiées — sans session,
  // on redirige vers le login au lieu de rendre un formulaire qui échouera.
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")
  return <OnboardingWizard />
}

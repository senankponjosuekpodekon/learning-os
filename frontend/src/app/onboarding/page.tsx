import { getTranslations } from "next-intl/server"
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

export default function OnboardingPage() {
  return <OnboardingWizard />
}

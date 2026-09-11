import type { Metadata } from "next"
import OnboardingWizard from "./OnboardingWizard"

export const metadata: Metadata = {
  title: "Onboarding | Learning OS",
  description: "Personnalise ton parcours Learning OS en définissant objectifs, disponibilités et expérience avant le test d'entrée.",
  openGraph: {
    title: "Onboarding Learning OS",
    description: "Réponds à 3 étapes pour calibrer ton parcours et accéder au test d'entrée.",
    type: "website",
    locale: "fr_FR",
    url: "https://learning-os.com/onboarding",
  },
}

export default function OnboardingPage() {
  return <OnboardingWizard />
}

import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Politique de confidentialité",
  description: "Politique de confidentialité et traitement des données de Learning OS.",
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16" style={{ color: "var(--foreground)" }}>
      <h1 className="text-3xl font-bold mb-8">Politique de confidentialité</h1>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Qui sommes-nous ?</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Learning OS est une plateforme de reconversion professionnelle autonome pilotée par l&apos;IA.
          Le responsable du traitement des données est Learning OS SAS, dont le siège social est situé
          au 22 rue de la Révolution Numérique, 75002 Paris, France.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Données collectées</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Nous collectons les données nécessaires au fonctionnement du service : identité, email, parcours,
          exercices soumis, notes, scores (GPA, score de sérieux), interactions avec la communauté,
          et données de navigation anonymisées.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Utilisation des données</h2>
        <ul className="list-disc list-inside text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          <li>Fourniture et amélioration des parcours de formation</li>
          <li>Correction automatique et revue pédagogique</li>
          <li>Attribution et vérification des certificats</li>
          <li>Communication relative au service</li>
          <li>Respect des obligations légales</li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Cookies</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Nous utilisons un cookie strictement nécessaire à l&apos;authentification (auth-token). Aucun cookie
          publicitaire ou traceur tiers n&apos;est déposé sans votre consentement explicite.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Vos droits</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Conformément au RGPD, vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de limitation,
          d&apos;opposition et de portabilité de vos données. Pour exercer ces droits, contactez-nous à
          {' '}<a href="mailto:privacy@learning-os.com" className="underline" style={{ color: "var(--primary)" }}>privacy@learning-os.com</a>.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-3">Modifications</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Cette politique peut être mise à jour à tout moment. La date de dernière mise à jour est indiquée
          en bas de page : {new Date().toLocaleDateString("fr-FR")}.
        </p>
      </section>
    </main>
  )
}

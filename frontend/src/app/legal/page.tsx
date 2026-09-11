import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Mentions légales",
  description: "Mentions légales de Learning OS.",
}

export default function LegalPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16" style={{ color: "var(--foreground)" }}>
      <h1 className="text-3xl font-bold mb-8">Mentions légales</h1>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Éditeur du site</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Le site Learning OS est édité par Learning OS SAS, société par actions simplifiée au capital social variable,
          immatriculée au RCS de Paris sous le numéro en cours d&apos;attribution.
        </p>
        <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--foreground-muted)" }}>
          Siège social : 22 rue de la Révolution Numérique, 75002 Paris, France.<br />
          Email : contact@learning-os.com
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Directeur de la publication</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Josué — Président de Learning OS SAS.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Hébergement</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Le site est hébergé par Render Services, Inc., 525 Market Street, San Francisco, CA 94105, États-Unis.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="text-xl font-semibold mb-3">Propriété intellectuelle</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          L&apos;ensemble des éléments constituant le site (textes, graphismes, logiciels, photographies, vidéos, logos,
          marques, etc.) est la propriété exclusive de Learning OS SAS ou de ses partenaires. Toute reproduction,
          représentation, modification, publication, adaptation ou exploitation, même partielle, est interdite sans
          autorisation préalable écrite.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-3">Données personnelles et cookies</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
          Pour toute question relative à la protection de vos données personnelles ou à l&apos;utilisation des cookies,
          veuillez consulter notre <a href="/privacy" className="underline" style={{ color: "var(--primary)" }}>Politique de confidentialité</a> ou nous contacter à
          {' '}<a href="mailto:privacy@learning-os.com" className="underline" style={{ color: "var(--primary)" }}>privacy@learning-os.com</a>.
        </p>
      </section>
    </main>
  )
}

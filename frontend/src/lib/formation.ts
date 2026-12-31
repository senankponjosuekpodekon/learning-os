/**
 * Données de la prochaine cohorte Stiamond Formation. À mettre à jour avant chaque session.
 * Les textes affichés sont dans messages/{fr,en}.json (clé "formation").
 */
export const COHORT = {
  webinarDate: "2027-01-23T18:00:00+01:00",
  registrationDeadline: "2027-01-29",
  startDate: "2027-02-01",
  endDate: "2027-02-12",
  seats: 12,
  // Valeurs d'affichage (le paiement se fait hors plateforme pour la première cohorte).
  priceStandardXof: 150_000,
  priceVipXof: 250_000,
  priceStandardEur: 490,
  priceVipEur: 790,
}

/** Contact d'inscription : WhatsApp si NEXT_PUBLIC_WHATSAPP_URL est défini (ex. https://wa.me/229XXXXXXXX), sinon email. */
export const CONTACT_URL = process.env.NEXT_PUBLIC_WHATSAPP_URL || "mailto:hello@stiamond.net?subject=Inscription%20Stiamond%20Formation"

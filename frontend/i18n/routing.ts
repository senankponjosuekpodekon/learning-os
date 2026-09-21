import { defineRouting } from "next-intl/routing"
import { createNavigation } from "next-intl/navigation"

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  // Pas de préfixe /en ou /fr dans l'URL : les routes vivent à la racine.
  // La locale est détectée via cookie NEXT_LOCALE / Accept-Language.
  localePrefix: "never",
})

export const { Link, redirect, usePathname, useRouter } = createNavigation(routing)

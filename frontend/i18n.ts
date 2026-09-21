import { getRequestConfig } from "next-intl/server"
import { cookies, headers } from "next/headers"

const LOCALES = ["fr", "en"] as const
type Locale = (typeof LOCALES)[number]

// Pas de middleware next-intl (il réécrit vers /[locale] qui n'existe pas → 404).
// Locale = cookie NEXT_LOCALE (set par LanguageSwitcher) sinon Accept-Language, défaut fr.
export default getRequestConfig(async () => {
  const store = await cookies()
  const raw = store.get("NEXT_LOCALE")?.value
  let locale: Locale = LOCALES.includes(raw as Locale) ? (raw as Locale) : "fr"

  if (!raw) {
    const accept = (await headers()).get("accept-language") ?? ""
    if (accept.toLowerCase().startsWith("en")) locale = "en"
  }

  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  }
})

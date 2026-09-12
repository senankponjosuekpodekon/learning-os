import { getRequestConfig } from "next-intl/server"

export default getRequestConfig(async ({ requestLocale }) => {
  const resolved = (await requestLocale) ?? "fr"
  return {
    locale: resolved,
    messages: (await import(`../messages/${resolved}.json`)).default,
  }
})

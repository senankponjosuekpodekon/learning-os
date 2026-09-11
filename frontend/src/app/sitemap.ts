import { API_URL as apiUrl } from "@/lib/api"
import type { MetadataRoute } from "next"
import { unstable_noStore } from "next/cache"

const staticRoutes = [
  "",
  "/about",
  "/domains",
  "/pricing",
  "/onboarding",
  "/onboarding/entry-test",
  "/legal",
  "/privacy",
  "/contact",
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  unstable_noStore()
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://learning-os.com"

  let tracks: { slug: string; updatedAt: string }[] = []
  try {
    const res = await fetch(`${apiUrl}/api/catalog/tracks`, { cache: "no-store" })
    if (res.ok) {
      const data = (await res.json()) as { tracks?: { slug: string; updatedAt: string }[] }
      tracks = data.tracks ?? []
    }
  } catch {
    // Backend may not be reachable during build; return static URLs only.
  }

  const urls: MetadataRoute.Sitemap = [
    ...staticRoutes.map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified: new Date().toISOString(),
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.6,
    })),
    ...tracks.map((track) => ({
      url: `${baseUrl}/track/${track.slug}`,
      lastModified: track.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]

  return urls
}

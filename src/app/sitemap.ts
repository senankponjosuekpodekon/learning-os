import type { MetadataRoute } from "next"
import { unstable_noStore } from "next/cache"
import { db } from "@/lib/db"

const staticRoutes = [
  "",
  "/about",
  "/domains",
  "/onboarding",
  "/onboarding/entry-test",
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  unstable_noStore()
  const baseUrl = "https://learning-os.com"

  let tracks: { slug: string; updatedAt: Date }[] = []
  try {
    tracks = await db.track.findMany({
      where: { isPublished: true },
      select: { slug: true, updatedAt: true },
    })
  } catch {
    // Database may not be migrated yet during the Docker build; return static URLs only.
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
      lastModified: track.updatedAt.toISOString(),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]

  return urls
}

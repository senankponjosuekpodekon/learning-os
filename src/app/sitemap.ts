import type { MetadataRoute } from "next"
import { db } from "@/lib/db"

const staticRoutes = [
  "",
  "/about",
  "/domains",
  "/onboarding",
  "/onboarding/entry-test",
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://learning-os.com"
  const tracks = await db.track.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } })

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

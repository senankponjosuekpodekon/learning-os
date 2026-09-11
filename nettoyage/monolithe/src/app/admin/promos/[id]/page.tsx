import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect, notFound } from "next/navigation"
import PromoAdminClient from "./PromoAdminClient"

export default async function AdminPromoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const { id } = await params

  const [promo, tracks, allUsers] = await Promise.all([
    id === "new"
      ? null
      : db.promo.findUnique({
          where: { id },
          include: {
            track: { include: { domain: true } },
            members: {
              include: {
                user: {
                  select: {
                    id: true, name: true, firstName: true, lastName: true, email: true,
                    enrollments: { where: { isActive: true }, include: { gpa: true }, take: 1 },
                  },
                },
              },
              orderBy: { joinedAt: "asc" },
            },
          },
        }),
    db.track.findMany({
      where: { isPublished: true },
      include: { domain: true },
      orderBy: { name: "asc" },
    }),
    db.user.findMany({
      where: { role: "LEARNER" },
      select: { id: true, name: true, firstName: true, lastName: true, email: true },
      orderBy: { name: "asc" },
    }),
  ])

  if (id !== "new" && !promo) notFound()

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">
        {id === "new" ? "Nouvelle promotion" : `Gérer — ${promo?.name}`}
      </h1>
      <PromoAdminClient
        promo={promo ? JSON.parse(JSON.stringify(promo)) : null}
        tracks={JSON.parse(JSON.stringify(tracks))}
        allUsers={JSON.parse(JSON.stringify(allUsers))}
      />
    </div>
  )
}

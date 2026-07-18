import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import PromoClient from "./PromoClient"

export default async function PromoPage() {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const membership = await db.promoMember.findFirst({
    where: { userId: session.user.id },
    include: {
      promo: {
        include: {
          track: { include: { domain: true } },
          _count: { select: { members: true } },
          members: {
            include: {
              user: {
                select: {
                  id: true, name: true, firstName: true, lastName: true,
                  enrollments: {
                    where: { isActive: true },
                    include: { gpa: true, seriousnessScore: true },
                    take: 1,
                  },
                },
              },
            },
            orderBy: { joinedAt: "asc" },
          },
          forumPosts: {
            where: { parentId: null },
            include: {
              user: { select: { id: true, name: true, firstName: true } },
              replies: {
                include: {
                  user: { select: { id: true, name: true, firstName: true } },
                },
                orderBy: { createdAt: "asc" },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 30,
          },
          events: {
            where: { scheduledAt: { gte: new Date() } },
            orderBy: { scheduledAt: "asc" },
            take: 3,
          },
        },
      },
    },
  })

  if (!membership) {
    return (
      <div className="p-4 md:p-8 text-center" style={{ color: "var(--foreground-muted)" }}>
        <div className="text-4xl mb-4">👥</div>
        <h2 className="text-xl font-bold mb-2" style={{ color: "var(--foreground)" }}>
          Tu n&apos;es pas encore dans une promo
        </h2>
        <p className="text-sm">Inscris-toi à un parcours pour rejoindre une promotion.</p>
      </div>
    )
  }

  return (
    <PromoClient
      promo={JSON.parse(JSON.stringify(membership.promo))}
      currentUserId={session.user.id}
    />
  )
}

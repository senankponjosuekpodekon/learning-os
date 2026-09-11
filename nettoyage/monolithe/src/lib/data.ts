import { db } from "@/lib/db"

/**
 * Public catalogue of domains and tracks.
 */
export async function getPublicDomains() {

  return db.domain.findMany({
    where: { isActive: true },
    include: {
      tracks: {
        where: { isPublished: true },
        include: { _count: { select: { levels: true } } },
        orderBy: { createdAt: "asc" },
      },
      marketSkills: {
        where: { horizon: "NOW" },
        orderBy: { demandScore: "desc" },
        take: 4,
      },
    },
    orderBy: { createdAt: "asc" },
  })
}

/**
 * Public track page with levels, modules and active promos.
 */
export async function getPublicTrack(slug: string) {

  return db.track.findUnique({
    where: { slug },
    include: {
      domain: true,
      levels: {
        orderBy: { order: "asc" },
        include: {
          modules: {
            where: { isPublished: true },
            orderBy: { order: "asc" },
            include: {
              skills: true,
              _count: { select: { exercises: true } },
            },
          },
        },
      },
      promos: {
        where: { status: "ACTIVE" },
        orderBy: { startDate: "asc" },
        select: { id: true, name: true, startDate: true },
        take: 3,
      },
    },
  })
}

type LeaderboardRow = {
  rank: number
  userId: string
  name: string
  gpa: number
  seriousness: number
  modulesCompleted: number
  isCurrentUser: boolean
}

type LeaderboardRowInput = Omit<LeaderboardRow, "rank">

/**
 * Leaderboard for a given promo.
 */
type PromoMemberWithUser = {
  user: {
    id: string
    firstName?: string | null
    lastName?: string | null
    name?: string | null
    email: string
    enrollments: Array<{
      gpa?: { currentGpa?: number | null } | null
      seriousnessScore?: { total?: number | null } | null
      moduleProgresses: unknown[]
    }>
  }
}

export async function getLeaderboard(promoId: string, currentUserId: string): Promise<LeaderboardRow[]> {

  const promoMembers = await db.promoMember.findMany({
    where: { promoId },
    include: {
      user: {
        include: {
          enrollments: {
            where: { isActive: true },
            include: {
              gpa: true,
              seriousnessScore: true,
              moduleProgresses: { where: { status: "COMPLETED" } },
            },
          },
        },
      },
    },
  })

  const rows: LeaderboardRowInput[] = promoMembers.map((pm: PromoMemberWithUser) => {
    const enroll = pm.user.enrollments[0]
    return {
      userId: pm.user.id,
      name: pm.user.firstName && pm.user.lastName
        ? `${pm.user.firstName} ${pm.user.lastName}`
        : pm.user.name ?? pm.user.email,
      gpa: enroll?.gpa?.currentGpa ?? 0,
      seriousness: enroll?.seriousnessScore?.total ?? 100,
      modulesCompleted: enroll?.moduleProgresses.length ?? 0,
      isCurrentUser: pm.user.id === currentUserId,
    }
  })

  rows.sort((a: LeaderboardRowInput, b: LeaderboardRowInput) => b.gpa - a.gpa || b.seriousness - a.seriousness)
  return rows.map((r: LeaderboardRowInput, i: number) => ({ ...r, rank: i + 1 }))
}

/**
 * Dashboard data for a learner.
 */
export async function getDashboardData(userId: string) {

  return db.user.findUnique({
    where: { id: userId },
    include: {
      enrollments: {
        where: { isActive: true },
        include: {
          track: { include: { domain: true } },
          gpa: true,
          seriousnessScore: true,
          moduleProgresses: {
            include: { module: true },
            orderBy: { module: { order: "asc" } },
            take: 8,
          },
        },
        take: 1,
      },
      promoMembers: {
        include: {
          promo: { include: { _count: { select: { members: true } } } },
        },
        take: 1,
      },
    },
  })
}

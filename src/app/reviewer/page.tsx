import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import ReviewerClient from "./ReviewerClient"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "REVIEWER", "PEDAGOGUE"]

export const metadata = {
  title: "Espace Reviewer — Learning OS",
}

export default async function ReviewerPage() {
  const session = await auth()
  if (!session) redirect("/auth/login")
  if (!allowedRoles.includes(session.user.role ?? "")) redirect("/dashboard")

  const isAdmin = session.user.role === "ADMIN" || session.user.role === "SUPER_ADMIN"

  const [reviews, learners, modules] = await Promise.all([
    db.review.findMany({
      where: isAdmin ? {} : { reviewerId: session.user.id },
      include: {
        learner: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
      orderBy: { scheduledAt: "asc" },
    }),
    db.user.findMany({
      where: { role: "LEARNER", isActive: true },
      select: { id: true, name: true, firstName: true, lastName: true, email: true },
      orderBy: { name: "asc" },
      take: 200,
    }),
    db.module.findMany({
      where: { isPublished: true },
      select: { id: true, title: true, code: true },
      orderBy: { order: "asc" },
    }),
  ])

  return (
    <ReviewerClient
      reviews={JSON.parse(JSON.stringify(reviews))}
      learners={JSON.parse(JSON.stringify(learners))}
      modules={JSON.parse(JSON.stringify(modules))}
      reviewerId={session.user.id}
      isAdmin={isAdmin}
    />
  )
}

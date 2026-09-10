import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import PedagogueClient from "./PedagogueClient"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

export const metadata = {
  title: "Espace Pédagogue — Learning OS",
}

export default async function PedagoguePage() {
  const session = await auth()
  if (!session) redirect("/auth/login")
  if (!allowedRoles.includes(session.user.role ?? "")) redirect("/dashboard")

  const [tickets, pendingReviews, strugglingLearners] = await Promise.all([
    db.supportTicket.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
        responder: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    }),
    db.review.count({ where: { status: "SCHEDULED" } }),
    db.enrollment.findMany({
      where: {
        isActive: true,
        seriousnessScore: { total: { lt: 60 } },
      },
      include: {
        user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
        seriousnessScore: { select: { total: true } },
        gpa: { select: { currentGpa: true } },
      },
      take: 20,
    }),
  ])

  return (
    <PedagogueClient
      tickets={JSON.parse(JSON.stringify(tickets))}
      pendingReviews={pendingReviews}
      strugglingLearners={JSON.parse(JSON.stringify(strugglingLearners))}
    />
  )
}

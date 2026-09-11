import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import SupportClient from "./SupportClient"

export const metadata = {
  title: "Support — Learning OS",
}

export default async function SupportPage() {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const [tickets, modules] = await Promise.all([
    db.supportTicket.findMany({
      where: { userId: session.user.id },
      include: {
        responder: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.module.findMany({
      where: { isPublished: true },
      select: { id: true, title: true, code: true },
      orderBy: { order: "asc" },
    }),
  ])

  return (
    <SupportClient
      tickets={JSON.parse(JSON.stringify(tickets))}
      modules={JSON.parse(JSON.stringify(modules))}
    />
  )
}

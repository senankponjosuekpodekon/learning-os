import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { notFound, redirect } from "next/navigation"
import ModuleClient from "./ModuleClient"

export default async function ModulePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const session = await auth()
  if (!session) redirect("/auth/login")

  const moduleData = await db.module.findUnique({
    where: { code },
    include: {
      exercises: { orderBy: { order: "asc" } },
      exams: true,
      skills: true,
      levelRef: {
        include: { track: { include: { domain: true } } },
      },
    },
  })

  if (!moduleData) notFound()

  const enrollment = await db.enrollment.findFirst({
    where: { userId: session.user.id, isActive: true },
    include: { track: true },
  })

  const progress = enrollment
    ? await db.moduleProgress.findUnique({
        where: {
          enrollmentId_moduleId: {
            enrollmentId: enrollment.id,
            moduleId: moduleData.id,
          },
        },
      })
    : null

  const submissions = await db.submission.findMany({
    where: { userId: session.user.id, moduleId: moduleData.id },
    orderBy: { submittedAt: "desc" },
    take: 5,
  })

  return (
    <ModuleClient
      module={JSON.parse(JSON.stringify(moduleData))}
      progress={JSON.parse(JSON.stringify(progress))}
      submissions={JSON.parse(JSON.stringify(submissions))}
      userId={session.user.id}
    />
  )
}

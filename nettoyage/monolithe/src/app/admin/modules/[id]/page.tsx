import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect, notFound } from "next/navigation"
import ModuleForm from "./ModuleForm"

export default async function AdminModuleEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await auth()
  if (!session) redirect("/auth/login")

  const { id } = await params

  const [module, levels] = await Promise.all([
    id === "new"
      ? null
      : db.module.findUnique({
          where: { id },
          include: {
            exercises: { orderBy: { order: "asc" } },
            skills: true,
            levelRef: { include: { track: { include: { domain: true } } } },
          },
        }),
    db.level.findMany({
      include: { track: { include: { domain: true } } },
      orderBy: [{ track: { domain: { name: "asc" } } }, { order: "asc" }],
    }),
  ])

  if (id !== "new" && !module) notFound()

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">
        {id === "new" ? "Nouveau module" : `Éditer — ${module?.code}`}
      </h1>
      <ModuleForm
        module={module ? JSON.parse(JSON.stringify(module)) : null}
        levels={JSON.parse(JSON.stringify(levels))}
      />
    </div>
  )
}

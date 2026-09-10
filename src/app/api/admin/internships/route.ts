import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const internships = await db.internship.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true, email: true } },
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ internships })
  } catch (err) {
    console.error("[ADMIN_INTERNSHIPS_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { userId, companyId, jobOfferId, startDate, endDate, status } = body
    if (!userId || !companyId) return NextResponse.json({ error: "userId et companyId requis." }, { status: 400 })

    const internship = await db.internship.create({
      data: {
        userId,
        companyId,
        jobOfferId: jobOfferId ?? null,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        status: status ?? "PENDING",
      },
    })

    return NextResponse.json({ internship }, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_INTERNSHIPS_POST]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)

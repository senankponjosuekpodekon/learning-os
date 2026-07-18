import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const companies = await db.company.findMany({
      where: { isPartner: true },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ companies })
  } catch (err) {
    console.error("[COMPANIES_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

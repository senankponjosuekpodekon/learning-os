import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { db } from "@/lib/db"
import { hitRateLimit } from "@/lib/rate-limit"

async function _POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  const limit = await hitRateLimit({ identifier: `register:${ip}`, limit: 5, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Trop de tentatives. Réessaye dans ${limit.retryAfter}s.` },
      { status: 429 }
    )
  }

  try {
    const { firstName, lastName, email, password, currentJob, weeklyHours, language } =
      await req.json()

    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json({ error: "Champs requis manquants." }, { status: 400 })
    }

    const existing = await db.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ error: "Un compte existe déjà avec cet email." }, { status: 409 })
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const user = await db.user.create({
      data: {
        email,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        currentJob: currentJob || null,
        weeklyHours: weeklyHours ? parseInt(weeklyHours) : null,
        language: language === "EN" ? "EN" : "FR",
        accounts: {
          create: {
            type: "credentials",
            provider: "credentials",
            providerAccountId: email,
            access_token: hashedPassword,
          },
        },
      },
    })

    return NextResponse.json({ success: true, userId: user.id }, { status: 201 })
  } catch (err) {
    console.error("[REGISTER_ERROR]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)

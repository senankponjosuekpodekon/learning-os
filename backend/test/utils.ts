import bcrypt from "bcryptjs"
import request from "supertest"
import { app } from "../src/app"
import { db } from "../src/lib/db"

export async function createUser({
  email,
  password,
  role = "LEARNER",
  firstName = "Test",
  lastName = "User",
  isActive = true,
}: {
  email: string
  password: string
  role?: string
  firstName?: string
  lastName?: string
  isActive?: boolean
}) {
  const hashed = await bcrypt.hash(password, 10)
  const user = await db.user.create({
    data: {
      email,
      firstName,
      lastName,
      name: `${firstName} ${lastName}`,
      role: role as any,
      isActive,
      accounts: {
        create: {
          type: "credentials",
          provider: "credentials",
          providerAccountId: email,
          access_token: hashed,
        },
      },
    },
  })
  return user
}

export async function createCompany(name: string) {
  return db.company.create({ data: { name, isPartner: true } })
}

export async function login(email: string, password: string) {
  const res = await request(app)
    .post("/api/auth/login")
    .set("X-Forwarded-For", email)
    .send({ email, password })
  return res.body.token
}

import { describe, it, expect, beforeEach } from "vitest"
import request from "supertest"
import { app } from "../src/app"
import { createUser } from "./utils"

beforeEach(() => {
  // @ts-ignore
  if (globalThis.__rateLimitStore) globalThis.__rateLimitStore.clear()
})

describe("POST /api/auth/login", () => {
  it("returns 200 and token for valid credentials", async () => {
    await createUser({ email: "login@example.com", password: "password123" })
    const res = await request(app).post("/api/auth/login").set("X-Forwarded-For", "login@example.com").send({ email: "login@example.com", password: "password123" })
    expect(res.status).toBe(200)
    expect(res.body.token).toBeDefined()
    expect(res.body.user.email).toBe("login@example.com")
  })

  it("returns 401 for invalid password", async () => {
    await createUser({ email: "login2@example.com", password: "password123" })
    const res = await request(app).post("/api/auth/login").set("X-Forwarded-For", "login2@example.com").send({ email: "login2@example.com", password: "wrongpassword" })
    expect(res.status).toBe(401)
  })

  it("returns 429 after too many attempts", async () => {
    await createUser({ email: "ratelimit@example.com", password: "password123" })
    for (let i = 0; i < 11; i++) {
      const res = await request(app).post("/api/auth/login").set("X-Forwarded-For", "ratelimit@example.com").send({ email: "ratelimit@example.com", password: "wrong" })
      if (i === 10) {
        expect(res.status).toBe(429)
      }
    }
  })
})

describe("POST /api/auth/forgot-password", () => {
  it("returns 200 even if email does not exist", async () => {
    const res = await request(app).post("/api/auth/forgot-password").set("X-Forwarded-For", "missing@example.com").send({ email: "missing@example.com" })
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
  })

  it("returns 429 after too many requests", async () => {
    for (let i = 0; i < 6; i++) {
      const res = await request(app).post("/api/auth/forgot-password").set("X-Forwarded-For", "rate@example.com").send({ email: "rate@example.com" })
      if (i === 5) {
        expect(res.status).toBe(429)
      }
    }
  })
})

import { describe, it, expect, vi } from "vitest"
import request from "supertest"
import { app } from "../src/app"
import { stripe } from "../src/lib/stripe"
import { createUser, login } from "./utils"

describe("POST /api/stripe/checkout", () => {
  it("creates a checkout session for authenticated user", async () => {
    await createUser({ email: "stripe@example.com", password: "password123" })
    const token = await login("stripe@example.com", "password123")

    if (!stripe) throw new Error("STRIPE_SECRET_KEY requis pour ce test")
    const createMock = vi.spyOn(stripe.checkout.sessions, "create").mockResolvedValue({
      url: "https://checkout.stripe.test/session",
    } as any)

    const res = await request(app)
      .post("/api/stripe/checkout")
      .set("Authorization", `Bearer ${token}`)
      .send({ plan: "MONTHLY" })

    expect(res.status).toBe(200)
    expect(res.body.url).toBe("https://checkout.stripe.test/session")
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "subscription",
        customer_email: "stripe@example.com",
      })
    )

    createMock.mockRestore()
  })

  it("returns 400 for unknown plan", async () => {
    await createUser({ email: "stripe2@example.com", password: "password123" })
    const token = await login("stripe2@example.com", "password123")
    const res = await request(app).post("/api/stripe/checkout").set("Authorization", `Bearer ${token}`).send({ plan: "UNKNOWN" })
    expect(res.status).toBe(400)
  })
})

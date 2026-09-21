import { describe, it, expect } from "vitest"
import request from "supertest"
import { app } from "../src/app"
import { db } from "../src/lib/db"
import { createUser, login } from "./utils"

async function seedReviewerScenario() {
  const reviewer = await createUser({ email: "reviewer@example.com", password: "password123", role: "REVIEWER" })
  const otherReviewer = await createUser({ email: "other@example.com", password: "password123", role: "REVIEWER" })
  const admin = await createUser({ email: "admin@example.com", password: "password123", role: "ADMIN" })

  const domain = await db.domain.create({ data: { name: "Test", slug: "test", description: "Domain test" } as any })
  const track = await db.track.create({ data: { domainId: domain.id, name: "Track", slug: "track", description: "Track test", targetJob: "Dev", estimatedMonths: 6 } as any })
  const level = await db.level.create({ data: { trackId: track.id, name: "Level 1", order: 1 } as any })
  const module = await db.module.create({
    data: {
      levelId: level.id,
      code: "M1",
      title: "Module 1",
      description: "",
      order: 1,
      isPublished: true,
    } as any,
  })
  const learner = await createUser({ email: "learner@example.com", password: "password123", role: "LEARNER" })

  return { reviewer, otherReviewer, admin, domain, track, level, module, learner }
}

describe("POST /api/reviewer/reviews", () => {
  it("prevents reviewer from assigning a review to another reviewer", async () => {
    const { reviewer, otherReviewer, learner, module } = await seedReviewerScenario()
    const token = await login("reviewer@example.com", "password123")
    expect(token).toBeDefined()
    const res = await request(app)
      .post("/api/reviewer/reviews")
      .set("Authorization", `Bearer ${token}`)
      .send({
        learnerId: learner.id,
        reviewerId: otherReviewer.id,
        moduleId: module.id,
        scheduledAt: new Date().toISOString(),
      })
    if (res.status !== 201) console.log("DEBUG reviewer POST", res.status, res.body)
    expect(res.status).toBe(201)
    expect(res.body.review.reviewerId).toBe(reviewer.id)
  })
})

describe("PATCH /api/reviewer/reviews/:id", () => {
  it("allows reviewer to update own review but not another reviewer's review", async () => {
    const { reviewer, otherReviewer, learner, module } = await seedReviewerScenario()
    const admin = await createUser({ email: "admin2@example.com", password: "password123", role: "ADMIN" })

    const ownReview = await db.review.create({
      data: {
        learnerId: learner.id,
        reviewerId: reviewer.id,
        moduleId: module.id,
        type: "HUMAN_REVIEW",
        scheduledAt: new Date(),
        status: "SCHEDULED",
      },
    })

    const otherReview = await db.review.create({
      data: {
        learnerId: learner.id,
        reviewerId: otherReviewer.id,
        moduleId: module.id,
        type: "HUMAN_REVIEW",
        scheduledAt: new Date(),
        status: "SCHEDULED",
      },
    })

    const reviewerToken = await login("reviewer@example.com", "password123")
    const ownRes = await request(app)
      .patch(`/api/reviewer/reviews/${ownReview.id}`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ status: "COMPLETED", score: 15 })
    expect(ownRes.status).toBe(200)

    const otherRes = await request(app)
      .patch(`/api/reviewer/reviews/${otherReview.id}`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ status: "COMPLETED", score: 15 })
    expect(otherRes.status).toBe(403)

    const adminToken = await login("admin2@example.com", "password123")
    const adminRes = await request(app)
      .patch(`/api/reviewer/reviews/${otherReview.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "COMPLETED", score: 15 })
    expect(adminRes.status).toBe(200)
  })
})

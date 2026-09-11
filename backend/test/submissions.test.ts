import { describe, it, expect, beforeEach } from "vitest"
import request from "supertest"
import { app } from "../src/app"
import { db } from "../src/lib/db"
import { subscribeToSubmission } from "../src/lib/submission-events"
import { createUser, login } from "./utils"

async function seedTrackAndModule() {
  const domain = await db.domain.create({ data: { name: "Test Domain", slug: "test-domain", description: "Test" } })
  const track = await db.track.create({
    data: {
      name: "Test Track",
      slug: "test-track",
      description: "Test track",
      targetJob: "Dev",
      estimatedMonths: 6,
      domainId: domain.id,
    },
  })
  const level = await db.level.create({
    data: {
      name: "Niveau 1",
      order: 1,
      trackId: track.id,
    },
  })
  const module = await db.module.create({
    data: {
      code: "TST-001",
      title: "Test Module",
      description: "A test module",
      order: 1,
      levelId: level.id,
      isPublished: true,
      durationDays: 7,
      gpaWeight: 1,
      exams: {
        create: {
          title: "Exam",
          description: "An exam",
          passingScore: 10,
          maxScore: 20,
        },
      },
      exercises: {
        create: {
          title: "Exercise",
          description: "An exercise",
          order: 1,
          isDefi: false,
        },
      },
    },
    include: { exams: true, exercises: true },
  })
  return { domain, track, level, module }
}

beforeEach(() => {
  // @ts-ignore
  if (globalThis.__rateLimitStore) globalThis.__rateLimitStore.clear()
})

describe("POST /api/submissions/create", () => {
  it("creates a submission and emits SSE events until COMPLETE", async () => {
    const { track, module } = await seedTrackAndModule()
    const user = await createUser({ email: "submit@example.com", password: "password123" })

    const enrollment = await db.enrollment.create({
      data: {
        userId: user.id,
        trackId: track.id,
        isActive: true,
        gpa: { create: { currentGpa: 0, totalModules: 0, passedModules: 0 } },
        seriousnessScore: { create: { total: 100 } },
      },
    })

    await db.moduleProgress.create({
      data: {
        enrollmentId: enrollment.id,
        moduleId: module.id,
        status: "UNLOCKED",
      },
    })

    const token = await login("submit@example.com", "password123")
    const clientRequestId = `test-${Date.now()}`

    const events: any[] = []
    const unsubscribe = subscribeToSubmission(clientRequestId, (event) => events.push(event))

    const res = await request(app)
      .post("/api/submissions/create")
      .set("Authorization", `Bearer ${token}`)
      .set("X-Forwarded-For", "submit@example.com")
      .send({
        moduleId: module.id,
        githubUrl: "not-a-valid-url",
        clientRequestId,
      })

    expect(res.status).toBe(200)
    expect(res.body.status).toBe("CORRECTING")

    await new Promise<void>((resolve) => {
      const start = Date.now()
      const interval = setInterval(() => {
        if (events.some((e) => e.type === "COMPLETE") || events.some((e) => e.type === "ERROR")) {
          clearInterval(interval)
          resolve()
        } else if (Date.now() - start > 10000) {
          clearInterval(interval)
          resolve()
        }
      }, 100)
    })

    unsubscribe()

    expect(events.some((e) => e.type === "START")).toBe(true)
    expect(events.some((e) => e.type === "CHECK_START")).toBe(true)
    expect(events.some((e) => e.type === "COMPLETE")).toBe(true)

    const complete = events.find((e) => e.type === "COMPLETE")
    expect(complete.passed).toBe(false)
    expect(complete.score).toBe(0)
    expect(complete.gpa).toBeDefined()
    expect(typeof complete.gpa).toBe("number")

    const submission = await db.submission.findFirst({
      where: { userId: user.id, moduleId: module.id },
    })
    expect(submission).not.toBeNull()
    expect(submission?.status).toBe("FAILED")
    expect(submission?.score).toBe(0)
  })
})

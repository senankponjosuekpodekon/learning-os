import { describe, it, expect, beforeEach, vi } from "vitest"
import request from "supertest"
import { app } from "../src/app"
import { db } from "../src/lib/db"
import { createUser, login } from "./utils"

// LLM indisponible en test : llmGenerateJson rejette instantanément (→ 502),
// ce qui évite d'attendre le timeout provider. Le quota est consommé avant l'appel.
vi.mock("../src/lib/llm", async (importOriginal) => {
  const mod = await importOriginal<typeof import("../src/lib/llm")>()
  return {
    ...mod,
    llmGenerateJson: vi.fn().mockRejectedValue(new Error("LLM unavailable in tests")),
  }
})

beforeEach(() => {
  // @ts-ignore
  if (globalThis.__rateLimitStore) globalThis.__rateLimitStore.clear()
})

let seq = 0
async function learnerToken(email?: string) {
  const e = email ?? `learner-${++seq}@test.dev`
  await createUser({ email: e, password: "password123" })
  return login(e, "password123")
}

async function adminToken(email = "admin@test.dev") {
  await createUser({ email, password: "password123", role: "ADMIN" })
  return login(email, "password123")
}

// ─── Portfolio ────────────────────────────────────────────────────────────────

describe("Portfolio /api/portfolio", () => {
  it("401 sans token", async () => {
    const res = await request(app).get("/api/portfolio")
    expect(res.status).toBe(401)
  })

  it("crée un artefact puis le liste", async () => {
    const token = await learnerToken()
    const create = await request(app)
      .post("/api/portfolio")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "RESUME", title: "Mon CV", content: "Contenu v1" })
    expect(create.status).toBe(201)
    expect(create.body.artifact.version).toBe(1)

    const list = await request(app).get("/api/portfolio").set("Authorization", `Bearer ${token}`)
    expect(list.status).toBe(200)
    expect(list.body.portfolio).toHaveLength(1)
  })

  it("versionne via parentId", async () => {
    const token = await learnerToken()
    const v1 = await request(app)
      .post("/api/portfolio")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "RESUME", title: "CV", content: "v1" })
    const v2 = await request(app)
      .post("/api/portfolio")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "RESUME", title: "CV", content: "v2", parentId: v1.body.artifact.id })
    expect(v2.status).toBe(201)
    expect(v2.body.artifact.version).toBe(2)
    expect(v2.body.artifact.parentId).toBe(v1.body.artifact.id)
  })

  it("400 si type invalide", async () => {
    const token = await learnerToken()
    const res = await request(app)
      .post("/api/portfolio")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "NOPE", title: "x", content: "y" })
    expect(res.status).toBe(400)
  })
})

// ─── Quota freemium ───────────────────────────────────────────────────────────

describe("Quota freemium (429)", () => {
  it("document review : 400 sans input, puis 429 après 3 usages", async () => {
    const token = await learnerToken()
    const bad = await request(app)
      .post("/api/reviews/document")
      .set("Authorization", `Bearer ${token}`)
      .send({ documentType: "RESUME" })
    expect(bad.status).toBe(400)

    // 3 usages gratuits → LLM down en test = 502, mais le quota est consommé avant l'appel LLM.
    for (let i = 0; i < 3; i++) {
      await request(app)
        .post("/api/reviews/document")
        .set("Authorization", `Bearer ${token}`)
        .send({ documentType: "RESUME", text: "Mon CV de test" })
    }
    const blocked = await request(app)
      .post("/api/reviews/document")
      .set("Authorization", `Bearer ${token}`)
      .send({ documentType: "RESUME", text: "Mon CV de test" })
    expect(blocked.status).toBe(429)
    expect(blocked.body.upgradeRequired).toBe(true)
  })

  it("career-studio/tasks : 400 sans role, 429 après quota", async () => {
    const token = await learnerToken()
    const bad = await request(app)
      .post("/api/career-studio/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({})
    expect(bad.status).toBe(400)

    for (let i = 0; i < 3; i++) {
      await request(app)
        .post("/api/career-studio/tasks")
        .set("Authorization", `Bearer ${token}`)
        .send({ role: "Dev" })
    }
    const blocked = await request(app)
      .post("/api/career-studio/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ role: "Dev" })
    expect(blocked.status).toBe(429)
  })

  it("utilisateur avec enrollment actif = illimité", async () => {
    const user = await createUser({ email: "enrolled@test.dev", password: "password123" })
    const domain = await db.domain.create({
      data: { name: `Tech-${Date.now()}`, slug: `tech-${Date.now()}`, description: "Domaine test" },
    })
    const track = await db.track.create({
      data: {
        domainId: domain.id,
        name: "Dev",
        slug: `dev-${Date.now()}`,
        description: "x",
        targetJob: "Développeur",
        estimatedMonths: 6,
      },
    })
    await db.enrollment.create({ data: { userId: user.id, trackId: track.id, isActive: true } })
    const token = await login("enrolled@test.dev", "password123")

    for (let i = 0; i < 4; i++) {
      const res = await request(app)
        .post("/api/career-studio/tasks")
        .set("Authorization", `Bearer ${token}`)
        .send({ role: "Dev" })
      // Jamais 429 — le LLM échoue en 502 mais le quota n'est pas bloquant.
      expect(res.status).not.toBe(429)
    }
  })
})

// ─── Admin prompts ────────────────────────────────────────────────────────────

describe("Admin /api/admin/prompts", () => {
  it("403 pour un learner", async () => {
    const token = await learnerToken()
    const res = await request(app).get("/api/admin/prompts").set("Authorization", `Bearer ${token}`)
    expect(res.status).toBe(403)
  })

  it("PUT + GET + DELETE override", async () => {
    const token = await adminToken()
    const put = await request(app)
      .put("/api/admin/prompts/document_review")
      .set("Authorization", `Bearer ${token}`)
      .send({ prompt: "Prompt custom {{documentText}}" })
    expect(put.status).toBe(200)

    const get = await request(app).get("/api/admin/prompts").set("Authorization", `Bearer ${token}`)
    expect(get.status).toBe(200)
    expect(get.body.keys).toContain("document_review")
    expect(get.body.overrides.document_review.prompt).toContain("custom")

    const del = await request(app)
      .delete("/api/admin/prompts/document_review")
      .set("Authorization", `Bearer ${token}`)
    expect(del.status).toBe(200)
  })

  it("400 si clé inconnue", async () => {
    const token = await adminToken()
    const res = await request(app)
      .put("/api/admin/prompts/unknown.key")
      .set("Authorization", `Bearer ${token}`)
      .send({ prompt: "x".repeat(20) })
    expect(res.status).toBe(400)
  })
})

// ─── Kanban candidatures ──────────────────────────────────────────────────────

describe("Kanban /api/offers/applications", () => {
  it("GET mine groupe par statut + PATCH change le statut", async () => {
    const user = await createUser({ email: "cand@test.dev", password: "password123" })
    const token = await login("cand@test.dev", "password123")
    const company = await db.company.create({ data: { name: "Acme", isPartner: true } })
    const offer = await db.jobOffer.create({
      data: { companyId: company.id, title: "Dev", description: "desc" },
    })
    const application = await db.jobApplication.create({
      data: { userId: user.id, jobOfferId: offer.id, status: "PENDING" },
    })

    const mine = await request(app)
      .get("/api/offers/applications/mine")
      .set("Authorization", `Bearer ${token}`)
    expect(mine.status).toBe(200)
    expect(mine.body.kanban.PENDING).toHaveLength(1)

    const patch = await request(app)
      .patch(`/api/offers/applications/${application.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "REVIEWING" })
    expect(patch.status).toBe(200)

    const after = await request(app)
      .get("/api/offers/applications/mine")
      .set("Authorization", `Bearer ${token}`)
    expect(after.body.kanban.REVIEWING).toHaveLength(1)
    expect(after.body.kanban.PENDING ?? []).toHaveLength(0)
  })
})

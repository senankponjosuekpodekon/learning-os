import { describe, it, expect, beforeEach } from "vitest"
import request from "supertest"
import { app } from "../src/app"
import { db } from "../src/lib/db"
import { createUser, login } from "./utils"
import { signResetToken, verifyToken, verifyResetToken, signEmailVerifyToken, passwordFingerprint } from "../src/lib/jwt"
import { safeRedirectPath } from "../src/lib/redirect"
import { escapeHtml } from "../src/lib/html"
import { isAllowedPushEndpoint } from "../src/routes/push"

beforeEach(() => {
  // @ts-ignore
  if (globalThis.__rateLimitStore) globalThis.__rateLimitStore.clear()
})

describe("tokens", () => {
  it("un token de reset ne peut pas servir de session", () => {
    const reset = signResetToken({ userId: "u1", email: "a@b.c", fp: "x" })
    expect(() => verifyToken(reset)).toThrow()
  })

  it("un token de vérification email ne peut pas servir de reset ni de session", () => {
    const t = signEmailVerifyToken({ userId: "u1", email: "a@b.c" })
    expect(() => verifyToken(t)).toThrow()
    expect(() => verifyResetToken(t)).toThrow()
  })

  it("l'empreinte change avec le hash du mot de passe", () => {
    expect(passwordFingerprint("hash1")).not.toBe(passwordFingerprint("hash2"))
  })
})

describe("helpers", () => {
  it("safeRedirectPath refuse les redirections externes", () => {
    expect(safeRedirectPath("//evil.com")).toBe("/dashboard")
    expect(safeRedirectPath("https://evil.com")).toBe("/dashboard")
    expect(safeRedirectPath("/\\evil.com")).toBe("/dashboard")
    expect(safeRedirectPath("/dashboard/profile")).toBe("/dashboard/profile")
  })

  it("escapeHtml neutralise les balises", () => {
    expect(escapeHtml('<img src=x onerror="a">')).not.toContain("<")
  })

  it("isAllowedPushEndpoint n'accepte que les services push en https", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true)
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true)
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/x")).toBe(false)
    expect(isAllowedPushEndpoint("https://169.254.169.254/latest")).toBe(false)
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.com/x")).toBe(false)
  })
})

describe("reset de mot de passe", () => {
  it("le token de reset est refusé comme session", async () => {
    const user = await createUser({ email: "reset-sess@example.com", password: "password123" })
    const reset = signResetToken({ userId: user.id, email: user.email, fp: "x" })
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${reset}`)
    expect(res.status).toBe(401)
  })
})

describe("élévation de rôle", () => {
  it("un ADMIN ne peut pas créer de SUPER_ADMIN", async () => {
    await createUser({ email: "adm@example.com", password: "password123", role: "ADMIN" })
    const target = await createUser({ email: "tgt@example.com", password: "password123" })
    const token = await login("adm@example.com", "password123")
    const res = await request(app)
      .patch(`/api/admin/users/${target.id}/role`)
      .set("Authorization", `Bearer ${token}`)
      .send({ role: "SUPER_ADMIN" })
    expect(res.status).toBe(403)
  })
})

describe("forum", () => {
  it("un apprenant ne peut pas publier dans ANNOUNCEMENT", async () => {
    await createUser({ email: "learner-forum@example.com", password: "password123" })
    const token = await login("learner-forum@example.com", "password123")
    const res = await request(app)
      .post("/api/forum/threads")
      .set("Authorization", `Bearer ${token}`)
      .send({ promoId: "any-promo", title: "Annonce", content: "Contenu", category: "ANNOUNCEMENT" })
    expect(res.status).toBe(403)
  })
})

describe("profil public", () => {
  it("un profil non public renvoie 404", async () => {
    const user = await createUser({ email: "private@example.com", password: "password123" })
    await db.user.update({ where: { id: user.id }, data: { isPublicProfile: false } })
    const res = await request(app).get(`/api/public/profile/${user.id}`)
    expect(res.status).toBe(404)
  })
})

describe("CSRF cookie", () => {
  it("refuse une mutation par cookie depuis une origine étrangère", async () => {
    await createUser({ email: "csrf@example.com", password: "password123" })
    const token = await login("csrf@example.com", "password123")
    const res = await request(app)
      .patch("/api/users/profile-visibility")
      .set("Cookie", `auth-token=${token}`)
      .set("Origin", "https://evil.example")
      .send({ isPublicProfile: true })
    expect(res.status).toBe(403)
  })
})

describe("révocation de sessions", () => {
  it("logout-all invalide les tokens émis avant", async () => {
    await createUser({ email: "revoke@example.com", password: "password123" })
    const token = await login("revoke@example.com", "password123")
    await new Promise((r) => setTimeout(r, 1100)) // iat a une précision d'une seconde
    const out = await request(app).post("/api/auth/logout-all").set("Authorization", `Bearer ${token}`)
    expect(out.status).toBe(200)
    const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`)
    expect(me.status).toBe(401)
  })
})

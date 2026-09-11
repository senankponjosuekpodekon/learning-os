import { describe, it, expect, beforeEach, vi } from "vitest"

type MockReturn<T extends (...args: any) => any> = ReturnType<typeof vi.fn<T>>

const mockDb = vi.hoisted(() => ({
  certificate: { findUnique: vi.fn() },
  user: { findUnique: vi.fn() },
  track: { findUnique: vi.fn() },
}))

vi.mock("@/lib/db", () => ({
  db: mockDb,
}))

import { GET } from "../../app/api/certificate/verify/route"

describe("/api/certificate/verify", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.certificate.findUnique.mockReset()
    mockDb.user.findUnique.mockReset()
    mockDb.track.findUnique.mockReset()
  })

  it("return 400 when code param missing", async () => {
    const response = await GET(new Request("http://localhost/api/certificate/verify"))
    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.error).toContain("Paramètre 'code' manquant")
  })

  it("return 404 when certificate not found", async () => {
    mockDb.certificate.findUnique.mockResolvedValueOnce(null)

    const response = await GET(new Request("http://localhost/api/certificate/verify?code=foo"))

    expect(mockDb.certificate.findUnique).toHaveBeenCalledWith({
      where: { verificationCode: "FOO" },
    })
    expect(response.status).toBe(404)
    const body = await response.json()
    expect(body.error).toContain("Certificat introuvable")
  })

  it("return certificate payload when found", async () => {
    const certificate = {
      id: "cert_1",
      userId: "user_1",
      trackId: "track_1",
      verificationCode: "LOS-ABCD-1234",
      certificateUrl: "/api/certificate/LOS-ABCD-1234",
      finalGpa: 16.4,
      seriousnessScore: 92,
      issuedAt: new Date("2026-06-21T18:30:00Z"),
    }

    mockDb.certificate.findUnique.mockResolvedValueOnce(certificate)
    mockDb.user.findUnique.mockResolvedValueOnce({ name: "Jane Doe" })
    mockDb.track.findUnique.mockResolvedValueOnce({ name: "AI Product Engineer", targetJob: "Ingénieur Produit IA" })

    const response = await GET(new Request("http://localhost/api/certificate/verify?code=los-abcd-1234"))

    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.verificationCode).toBe(certificate.verificationCode)
    expect(body.publicUrl).toBe("https://learning-os.com/verify/LOS-ABCD-1234")
    expect(body.holder).toBe("Jane Doe")
    expect(body.track).toBe("AI Product Engineer")
    expect(body.targetJob).toBe("Ingénieur Produit IA")
    expect(body.finalGpa).toBeCloseTo(16.4)
    expect(body.seriousnessScore).toBe(92)
    expect(body.score).toBe(82)
    expect(body.issuedAt).toBe(certificate.issuedAt.toISOString())
  })
})

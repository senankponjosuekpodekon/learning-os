import { describe, it, expect, beforeEach, vi } from "vitest"

const mockDb = vi.hoisted(() => ({
  certificate: { findUnique: vi.fn() },
}))

const mockGeneratePdf = vi.hoisted(() => vi.fn())

vi.mock("@/lib/db", () => ({
  db: mockDb,
}))

vi.mock("@/lib/certificate", () => ({
  generateCertificatePdf: mockGeneratePdf,
}))

import { GET } from "../../app/api/certificate/[code]/route"

describe("/api/certificate/[code]", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.certificate.findUnique.mockReset()
    mockGeneratePdf.mockReset()
  })

  const handler = (code: string) => GET(new Request("http://localhost"), { params: Promise.resolve({ code }) })

  it("returns 404 when certificate not found", async () => {
    mockDb.certificate.findUnique.mockResolvedValueOnce(null)

    const response = await handler("LOS-404")

    expect(response.status).toBe(404)
    const body = await response.json()
    expect(body.error).toContain("Certificat introuvable")
  })

  it("returns 404 when enrollment missing", async () => {
    mockDb.certificate.findUnique.mockResolvedValueOnce({
      verificationCode: "LOS-MISSING",
      enrollment: null,
    })

    const response = await handler("LOS-MISSING")
    expect(response.status).toBe(404)
    const body = await response.json()
    expect(body.error).toContain("Données de parcours manquantes")
  })

  it("redirects to uploaded URL when certificate has an uploaded URL", async () => {
    mockDb.certificate.findUnique.mockResolvedValueOnce({
      verificationCode: "LOS-ABCD-1234",
      certificateUrl: "https://utfs.io/f/certificat-uploaded.pdf",
      finalGpa: 16.4,
      seriousnessScore: 92,
      issuedAt: new Date("2026-06-21T18:30:00Z"),
      user: { name: "Jane Doe", firstName: "Jane", lastName: "Doe" },
      enrollment: {
        track: {
          name: "AI Product Engineer",
          targetJob: "Ingénieur Produit IA",
          domain: { name: "IA" },
        },
        moduleProgresses: Array.from({ length: 5 }),
      },
    })

    const response = await handler("LOS-ABCD-1234")

    expect(mockGeneratePdf).not.toHaveBeenCalled()
    expect(response.status).toBe(303)
    expect(response.headers.get("Location")).toBe("https://utfs.io/f/certificat-uploaded.pdf")
  })

  it("streams pdf when certificate exists without uploaded URL", async () => {
    const issuedAt = new Date("2026-06-21T18:30:00Z")
    const certificate = {
      verificationCode: "LOS-ABCD-1234",
      certificateUrl: "/api/certificate/LOS-ABCD-1234",
      finalGpa: 16.4,
      seriousnessScore: 92,
      issuedAt,
      user: { name: "Jane Doe", firstName: "Jane", lastName: "Doe" },
      enrollment: {
        track: {
          name: "AI Product Engineer",
          targetJob: "Ingénieur Produit IA",
          domain: { name: "IA" },
        },
        moduleProgresses: Array.from({ length: 5 }),
      },
    }

    mockDb.certificate.findUnique.mockResolvedValueOnce(certificate)
    mockGeneratePdf.mockResolvedValueOnce(Buffer.from("pdf"))

    const response = await handler("LOS-ABCD-1234")

    expect(mockGeneratePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        verificationCode: "LOS-ABCD-1234",
        verificationUrl: "https://learning-os.com/verify/LOS-ABCD-1234",
      })
    )
    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("application/pdf")
    const buffer = Buffer.from(await response.arrayBuffer())
    expect(buffer.toString()).toBe("pdf")
  })
})

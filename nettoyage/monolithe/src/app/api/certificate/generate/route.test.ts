import { describe, it, expect, beforeEach, vi } from "vitest"

const mockSafeAuth = vi.hoisted(() => vi.fn())
const mockHitRateLimit = vi.hoisted(() => vi.fn())
const mockIssueCertificate = vi.hoisted(() => vi.fn())

const mockDb = vi.hoisted(() => ({
  enrollment: { findFirst: vi.fn() },
}))

vi.mock("@/lib/auth", () => ({ safeAuth: mockSafeAuth }))
vi.mock("@/lib/rate-limit", () => ({ hitRateLimit: mockHitRateLimit }))
vi.mock("@/lib/certificate", () => ({ issueCertificate: mockIssueCertificate }))
vi.mock("@/lib/db", () => ({ db: mockDb }))

import { GET } from "./route"

describe("/api/certificate/generate", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockHitRateLimit.mockReset()
    mockIssueCertificate.mockReset()
    mockDb.enrollment.findFirst.mockReset()
  })

  it("renvoie 429 quand la rate limit est dépassée", async () => {
    mockSafeAuth.mockResolvedValueOnce({ user: { id: "user_1" } })
    mockHitRateLimit.mockReturnValueOnce({ ok: false, retryAfter: 42 })

    const response = await GET()

    expect(response.status).toBe(429)
    const body = await response.json()
    expect(body.error).toContain("42")
    expect(mockIssueCertificate).not.toHaveBeenCalled()
  })

  it("génère le certificat et redirige vers l'URL stockée", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://learning-os.com"
    mockSafeAuth.mockResolvedValueOnce({ user: { id: "user_1" } })
    mockHitRateLimit.mockReturnValueOnce({ ok: true })

    mockDb.enrollment.findFirst.mockResolvedValueOnce({
      id: "enroll_1",
      trackId: "track_1",
      track: {
        name: "AI Product Engineer",
        targetJob: "Product AI",
        minGpaForCert: 12,
      },
      gpa: { currentGpa: 16 },
      seriousnessScore: { total: 92 },
      moduleProgresses: [{ module: { skills: [] } }],
    })
    mockIssueCertificate.mockResolvedValueOnce({
      verificationCode: "LOS-A1B2C3D4-D4C3B2A1",
      certificateUrl: "https://utfs.io/f/certificat.pdf",
    })

    const response = await GET()

    expect(response.status).toBe(303)
    expect(response.headers.get("Location")).toBe("https://utfs.io/f/certificat.pdf")
    expect(mockIssueCertificate).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_1",
        trackId: "track_1",
        finalGpa: 16,
      })
    )
  })
})

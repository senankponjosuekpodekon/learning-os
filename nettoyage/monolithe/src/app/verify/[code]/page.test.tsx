import { describe, it, expect, beforeEach, vi } from "vitest"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"

const mockDb = vi.hoisted(() => ({
  certificate: { findUnique: vi.fn() },
  user: { findUnique: vi.fn() },
  track: { findUnique: vi.fn() },
}))

vi.mock("@/lib/db", () => ({
  db: mockDb,
}))

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href} data-testid="link">
      {children}
    </a>
  ),
}))

vi.mock("@/components/copy-button", () => ({
  CopyButton: ({ value }: { value: string }) => <span data-testid="copy">{value}</span>,
}))

const notFoundMock = vi.fn(() => {
  throw new Error("NOT_FOUND")
})

vi.mock("next/navigation", () => ({
  notFound: () => notFoundMock(),
}))

import VerifyCertificatePage from "./page"

describe("/verify/[code] page", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.certificate.findUnique.mockReset()
    mockDb.user.findUnique.mockReset()
    mockDb.track.findUnique.mockReset()
  })

  it("calls notFound when certificate missing", async () => {
    mockDb.certificate.findUnique.mockResolvedValueOnce(null)

    await expect(
      VerifyCertificatePage({ params: Promise.resolve({ code: "los" }) })
    ).rejects.toThrow("NOT_FOUND")
  })

  it("renders holder, track and code", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://learning-os.com"

    mockDb.certificate.findUnique.mockResolvedValueOnce({
      verificationCode: "LOS-ABCD-1234",
      userId: "user_1",
      trackId: "track_1",
      issuedAt: new Date("2026-06-21T18:30:00Z"),
      finalGpa: 16,
    })
    mockDb.user.findUnique.mockResolvedValueOnce({ name: "Jane Doe" })
    mockDb.track.findUnique.mockResolvedValueOnce({ name: "AI Product Engineer", targetJob: "Ingénieur Produit IA" })

    const element = await VerifyCertificatePage({ params: Promise.resolve({ code: "los-abcd-1234" }) })
    const html = renderToStaticMarkup(element)

    expect(html).toContain("Jane Doe")
    expect(html).toContain("AI Product Engineer")
    expect(html).toContain("LOS-ABCD-1234")
  })
})

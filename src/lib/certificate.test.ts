import { describe, it, expect } from "vitest"
import { buildCertificateHtml } from "./certificate"

describe("buildCertificateHtml", () => {
  it("génère un template cohérent", () => {
    const html = buildCertificateHtml({
      name: "Jane Doe",
      trackName: "AI Product Engineer",
      domainName: "Intelligence Artificielle",
      targetJob: "Product AI",
      gpa: 16.4,
      seriousness: 92,
      completedModules: 8,
      verificationCode: "LOS-ABCD-1234",
      verificationUrl: "https://learning-os.com/verify/LOS-ABCD-1234",
      issuedAt: "12 juillet 2026",
      qrDataUrl: "data:image/png;base64,QR",
    })

    expect(html).toMatchSnapshot()
  })
})

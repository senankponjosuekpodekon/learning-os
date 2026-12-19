import { describe, it, expect } from "vitest"
import { generateTotpSecret, verifyTotp, encryptSecret, decryptSecret, otpauthUrl } from "../src/lib/totp"

// Vecteur RFC 6238 (SHA-1) : secret ASCII "12345678901234567890" = base32 GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ ; à T=59 s le code à 8 chiffres est 94287082 → 6 chiffres : 287082
describe("totp", () => {
  const rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"

  it("valide le vecteur de test RFC 6238", () => {
    expect(verifyTotp(rfcSecret, "287082", null, 59_000)).not.toBeNull()
  })

  it("refuse un mauvais code et un code non numérique", () => {
    expect(verifyTotp(rfcSecret, "000000", null, 59_000)).toBeNull()
    expect(verifyTotp(rfcSecret, "abcdef", null, 59_000)).toBeNull()
  })

  it("interdit le rejeu d'un code déjà utilisé", () => {
    const step = verifyTotp(rfcSecret, "287082", null, 59_000)!
    expect(verifyTotp(rfcSecret, "287082", step, 59_000)).toBeNull()
  })

  it("chiffre et déchiffre le secret", () => {
    const secret = generateTotpSecret()
    const stored = encryptSecret(secret)
    expect(stored).not.toContain(secret)
    expect(decryptSecret(stored)).toBe(secret)
  })

  it("construit une URL otpauth", () => {
    expect(otpauthUrl("ABC", "a@b.c")).toContain("secret=ABC")
  })
})

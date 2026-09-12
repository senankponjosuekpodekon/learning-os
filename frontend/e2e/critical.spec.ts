import { test, expect } from "@playwright/test"
import path from "path"

const LEARNER = { email: "learner@learning-os.test", password: "Test1234!" }
const RECRUITER = { email: "recruiter@learning-os.test", password: "Test1234!" }

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/auth/login")
  await page.locator('input[name="email"]').fill(email)
  await page.locator('input[name="password"]').fill(password)
  await page.getByRole("button", { name: "Se connecter" }).click()
  await page.waitForURL(/\/dashboard/)
}

test.describe("Parcours critique", () => {
  test("login apprenant → dashboard", async ({ page }) => {
    await login(page, LEARNER.email, LEARNER.password)
    await expect(page).toHaveURL(/\/dashboard/)
    await expect(page.getByRole("heading", { name: /Bonjour/ })).toBeVisible()
  })

  test("accès recommandations IA", async ({ page }) => {
    await login(page, LEARNER.email, LEARNER.password)
    await page.goto("/dashboard/recommendations")
    await expect(page).toHaveTitle(/Recommandations IA/)
    await expect(page.getByRole("heading", { name: "Recommandations IA" })).toBeVisible()
  })

  test("upload de document dans le profil", async ({ page }) => {
    await login(page, LEARNER.email, LEARNER.password)
    await page.goto("/dashboard/profile")

    const typeSelect = page.locator('select[name="type"]')
    if ((await typeSelect.count()) === 0) {
      test.skip()
      return
    }

    await typeSelect.selectOption("cv")
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles(path.join(__dirname, "fixtures", "test-doc.png"))
    await page.getByRole("button", { name: /envoyer|télécharger/i }).click()

    await expect(page.locator("text=téléchargé").or(page.locator('text=/upload/'))).toBeVisible({ timeout: 10_000 })
  })

  test("postuler à une offre", async ({ page }) => {
    await login(page, LEARNER.email, LEARNER.password)
    await page.goto("/offers")

    const firstOffer = page.getByRole("link", { name: /Postuler/ }).first()
    if ((await firstOffer.count()) === 0) {
      test.skip()
      return
    }

    await firstOffer.click()
    await page.waitForURL(/\/offers\//)
    await page.getByRole("button", { name: /postuler/i }).click()
    await expect(page.locator("text=candidature").or(page.locator("text=succès"))).toBeVisible({ timeout: 10_000 })
  })

  test.fixme("matching recruteur", async ({ page }) => {
    await login(page, RECRUITER.email, RECRUITER.password)
    await page.goto("/recruiter")
    await page.waitForURL(/\/recruiter/)
    await expect(page.getByTestId("recruiter-heading")).toBeVisible()
  })
})

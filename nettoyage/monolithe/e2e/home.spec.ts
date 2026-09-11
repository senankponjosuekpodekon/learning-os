import { test, expect } from "@playwright/test"

test.describe("Homepage", () => {
  test("should display the brand and call-to-action", async ({ page }) => {
    await page.goto("/")
    await expect(page.locator("h1")).toContainText(/Change de métier/i)
  })

  test("should have a working login link", async ({ page }) => {
    await page.goto("/")
    const loginLink = page.getByRole("link", { name: /connexion|login/i })
    await expect(loginLink).toBeVisible()
  })
})

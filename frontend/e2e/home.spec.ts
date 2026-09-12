import { test, expect } from "@playwright/test"

test.describe("Learning OS public pages", () => {
  test("home page loads and shows navigation", async ({ page }) => {
    await page.goto("/")
    await expect(page).toHaveTitle(/Learning OS/)
    await expect(page.getByRole("link", { name: "Commencer" }).first()).toBeVisible()
  })

  test("about page is accessible", async ({ page }) => {
    await page.goto("/about")
    await expect(page).toHaveURL(/\/about/)
  })

  test("login page has form", async ({ page }) => {
    await page.goto("/auth/login")
    await expect(page.locator('input[type="email"]')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toBeVisible()
  })
})

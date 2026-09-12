import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  timeout: 120_000,
  use: {
    baseURL: process.env.FRONTEND_URL || "http://localhost:3002",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "cd ../backend && npm run dev",
      url: "http://localhost:4000/health",
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        FRONTEND_URL: "http://localhost:3002",
      },
    },
    {
      command: "npm run dev",
      url: "http://localhost:3002",
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:4000",
      },
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
})

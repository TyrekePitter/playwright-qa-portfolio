import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  timeout: 15000,
  expect: { timeout: 5000 },
  use: {
    trace: "on-first-retry",
    testIdAttribute: "data-test",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox",  use: { ...devices["Desktop Firefox"] } },
    { name: "webkit",   use: { ...devices["Desktop Safari"] } },
    {
      name: "local-app",
      testDir: "./tests-local",
      use: {
        ...devices["Desktop Chrome"],
        // App under test emits data-testid, not the data-test used by saucedemo.
        testIdAttribute: "data-testid",
        baseURL: process.env.APP_URL ?? "http://localhost:8501",
      },
    },
  ],
});

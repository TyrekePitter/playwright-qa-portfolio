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
      // Streamlit serves one session per connection and re-runs the script
      // for each. Four parallel workers starved it: the page returned a
      // header shell and every locator failed as not-found. Measured
      // 2026-08-23 -- 4 workers 1 passed 15 failed, 1 worker 6 passed.
      workers: 1,
      use: {
        ...devices["Desktop Chrome"],
        // App under test emits data-testid, not the data-test used by saucedemo.
        testIdAttribute: "data-testid",
        baseURL: process.env.APP_URL ?? "http://localhost:8501",
      },
    },
    {
      name: "api",
      testDir: "./tests-api",
      // The three browser projects inherit the top-level testDir, so a
      // spec placed there runs once per engine for identical results.
      // API tests need no browser. Own testDir keeps the count honest:
      // one spec, one run. Same mechanism as local-app above.
      use: {
        baseURL: "https://jsonplaceholder.typicode.com",
      },
    },
  ],
});

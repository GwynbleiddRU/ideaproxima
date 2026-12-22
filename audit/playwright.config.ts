import { defineConfig, devices } from "@playwright/test";

/**
 * Browser audit of the production build: end-to-end flows, accessibility scans, performance budgets and a
 * screenshot set. Runs against an isolated server (audit/server.ts) with a fresh demo database.
 *
 *   npm run test:e2e           build, then every project except screenshots
 *   npm run audit:screenshots  build, then the screenshot set (audit/artifacts/screenshots)
 */
const PORT = Number(process.env.AUDIT_PORT ?? 3100);
const artifactSuffix = process.env.AUDIT_PROJECT ? "-" + process.env.AUDIT_PROJECT : "";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./artifacts/test-results" + artifactSuffix,
  // One shared database: specs that write data run in order.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { outputFolder: "./artifacts/report" + artifactSuffix, open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npx tsx server.ts",
      url: `http://localhost:${PORT}/v1/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // A separate in-memory API lets the registration test observe a real, short-lived 429.
      command: "node ../apps/api/dist/main.js",
      url: `http://127.0.0.1:${PORT + 1}/readyz`,
      env: {
        NODE_ENV: "test",
        DATABASE_URL: "pglite:memory",
        PORT: String(PORT + 1),
        JOBS_MODE: "off",
        RATE_LIMITS: "on",
        REGISTRATION_CHALLENGE: "pow",
        RATE_LIMIT_STORE: "memory",
        RATE_LIMIT_OVERRIDES: JSON.stringify({
          "auth.register": {
            anonymous: [
              { limit: 1, periodSeconds: 10 },
              { limit: 10, periodSeconds: 86400 },
            ],
          },
        }),
      },
    },
  ],
  projects: [
    {
      name: "chromium",
      testIgnore: /screenshots\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      testIgnore: /(?:screenshots|performance)\.spec\.ts/,
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      testIgnore: /(?:screenshots|performance)\.spec\.ts/,
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "webkit-phone",
      testMatch: /(?:accessibility|localization|policies|public-web)\.spec\.ts/,
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "screenshots",
      testMatch: /screenshots\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});

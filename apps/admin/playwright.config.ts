import { defineConfig, devices } from "@playwright/test";

/** Runs against a running stack (API + Postgres + admin). Needs E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"]] : "list",
  use: { baseURL: process.env.E2E_ADMIN_URL ?? "http://localhost:3101", trace: "retain-on-failure" },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }],
});

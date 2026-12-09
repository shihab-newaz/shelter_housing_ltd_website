import { defineConfig, devices } from "@playwright/test";

/**
 * Smoke tests for a running deployment (see e2e/). Point them at it with
 * SMOKE_BASE_URL; the default is the local Workers preview (`npm run preview`).
 *
 *   SMOKE_BASE_URL=https://<preview>.workers.dev npm run test:smoke
 *
 * The contact test submits a real inquiry: run it only where Turnstile uses
 * Cloudflare's test keys, never against production.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: process.env.SMOKE_BASE_URL ?? "http://localhost:8787",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});

import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

/**
 * When APP_PASSWORD protection is enabled (see .env), tests authenticate with a
 * REAL session cookie (see global-setup.ts) so every request — including file
 * downloads — runs as a legitimately logged-in user. Without a password (the
 * personal-use default) the app is open and no session is used.
 */
const statePath = path.join(process.cwd(), "tests", "e2e", ".auth.json");

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  // Serialized: the dev server compiles routes lazily on first hit, and
  // parallel workers would race that warm-up.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    ...(fs.existsSync(statePath) ? { storageState: statePath } : {}),
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

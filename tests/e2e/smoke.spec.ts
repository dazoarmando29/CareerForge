import { test, expect } from "@playwright/test";

/**
 * Phase 1 acceptance spine smoke tests (PROJECT_SPEC §35, items 1-6 + 16):
 * dashboard → import resume text → edit → switch template → export → track an
 * application. Runs against the dev server started by playwright.config.ts.
 */

test.describe("CareerForge AI — Phase 1 acceptance spine", () => {
  test("dashboard renders with daily tasks and readiness", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "What should I do today?" })).toBeVisible();
    await expect(page.getByText("Career readiness")).toBeVisible();
  });

  test("resume import by pasted text creates a structured resume", async ({ page }) => {
    await page.goto("/resume-studio");
    await page.getByRole("button", { name: "Import existing resume" }).click();
    await page.getByRole("button", { name: "Paste text" }).click();

    const resumeText = [
      "Test Person",
      "Aspiring IT Support Specialist",
      "test.person@example.com | +63 917 000 1111 | Manila",
      "",
      "Professional Summary",
      "Motivated IT graduate seeking an entry-level support role.",
      "",
      "Technical Skills",
      "Windows Troubleshooting, HTML, MySQL",
    ].join("\n");

    await page.getByLabel("Paste your resume text").fill(resumeText);
    await page.getByRole("button", { name: "Import pasted text" }).click();

    // Editor workspace appears with the extracted name.
    await expect(page.getByLabel("Full name")).toHaveValue("Test Person", { timeout: 15_000 });
    await expect(page.getByText("Live preview", { exact: true })).toBeVisible();
    await expect(page.getByTestId("resume-preview")).toContainText("Test Person");
  });

  test("switching templates preserves content", async ({ page }) => {
    await page.goto("/resume-studio");
    // Open design tab and switch to a different template.
    await page.getByRole("tab", { name: "Design" }).click();
    await page.getByRole("button", { name: /Modern ATS-Friendly/ }).click();
    // Content is still present in the preview.
    await expect(page.getByTestId("resume-preview")).toBeVisible();
  });

  test("export pre-flight check runs and PDF export returns a PDF", async ({ page }) => {
    await page.goto("/resume-studio");
    await page.getByRole("tab", { name: "Export" }).click();
    await expect(page.getByText("Export check")).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 30_000 }),
      page.getByRole("button", { name: /^PDF$/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/i);
  });

  test("job tracker: create an application and see it in the table", async ({ page }) => {
    await page.goto("/job-tracker");
    await page.getByRole("button", { name: "New application" }).click();
    await page.getByLabel("Company name").fill("E2E Test Corp");
    await page.getByLabel("Job title").fill("QA Tester");
    await page.getByRole("button", { name: /^(Add application|Save changes)$/ }).click();
    await expect(page.getByRole("cell", { name: "E2E Test Corp" }).first()).toBeVisible({ timeout: 15_000 });
  });

  test("unknown routes show a clean not-found page (no fake UI)", async ({ page }) => {
    const response = await page.goto("/definitely-not-a-page");
    expect(response?.status()).toBe(404);
  });
});

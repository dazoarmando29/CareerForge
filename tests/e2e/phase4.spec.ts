import { test, expect } from "@playwright/test";

/**
 * Phase 4 acceptance spine (PROJECT_SPEC §20-25):
 * job-posting safety → portfolio blueprints → document generation honesty →
 * salary estimates with dated sources → interview day brief → mentor answers
 * from real data → application analytics.
 */

test.describe("CareerForge AI — Phase 4 acceptance spine", () => {
  test("job discovery: flags a scam posting and keeps the disclaimer", async ({ page }) => {
    await page.goto("/job-discovery");
    await page.getByLabel(/job posting text/i).first().fill(
      "Data encoders needed! Earn 30000 per week. Pay a registration fee of 500 pesos via GCash to get hired immediately. Limited slots, no interview needed."
    );
    await page.getByRole("button", { name: /check this posting/i }).click();
    await expect(page.getByText(/high|serious warning/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/never declares|not a verdict|without adequate evidence/i).first()).toBeVisible();
  });

  test("portfolio: blueprint library offers real, specified projects", async ({ page }) => {
    await page.goto("/portfolio");
    await expect(page.getByText(/only list projects you actually completed/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/help desk ticketing/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /start this project/i }).first()).toBeVisible();
  });

  test("documents: generated drafts show placeholders and the never-auto-send notice", async ({ page }) => {
    await page.goto("/documents");
    await page.getByRole("button", { name: /generate/i }).first().click();
    await expect(page.getByText(/nothing is ever sent automatically/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/\[|PLACEHOLDER|missing/i).first()).toBeVisible();
  });

  test("salary: take-home estimate labels statutory sources with effective dates", async ({ page }) => {
    await page.goto("/salary");
    await expect(page.getByText(/effective|effective date/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/estimate/i).first()).toBeVisible();
    await expect(page.getByText(/bir\.gov\.ph|sss\.gov\.ph/i).first()).toBeVisible();
  });

  test("interview day: brief lists missing items honestly with a 15-minute review", async ({ page }) => {
    await page.goto("/interview-day");
    await expect(page.getByText(/15-minute|emergency/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/checklist|things to prepare/i).first()).toBeVisible();
  });

  test("mentor: answers from your data with a mode label", async ({ page }) => {
    await page.goto("/mentor");
    await page.getByRole("button", { name: /ready to apply/i }).first().click();
    await expect(page.getByText(/offline|ai answer/i).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/evidence/i).first()).toBeVisible();
  });

  test("analytics: pipeline funnel renders from tracked applications", async ({ page }) => {
    await page.goto("/progress-analytics");
    await expect(page.getByText(/funnel|pipeline|conversion/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/possible explanation|not.*conclusion|caveat/i).first()).toBeVisible();
  });
});

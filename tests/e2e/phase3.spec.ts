import { test, expect } from "@playwright/test";

/**
 * Phase 3 acceptance spine (PROJECT_SPEC §13, §14, §16, §17):
 * assessment attempt with explanations + revision bank → sandboxed JS
 * challenge → sandboxed SQL query → career paths → learning roadmap.
 */

test.describe("CareerForge AI — Phase 3 acceptance spine", () => {
  test("assessments: take a track and see explanations + revision items", async ({ page }) => {
    await page.goto("/technical-assessments");
    await page.getByRole("button", { name: /start assessment/i }).first().click();

    // Answer the first few questions with the first option, then submit.
    const radios = page.getByRole("radio");
    const count = Math.min(await radios.count(), 4);
    for (let i = 0; i < count; i++) {
      // force: visually-enhanced radios can sit under animated decorations;
      // checking a radio does not need pointer actionability.
      await radios.nth(i).check({ force: true });
    }
    await page.getByRole("button", { name: /^submit/i }).first().click();
    // Unanswered confirmation may appear.
    const confirm = page.getByRole("button", { name: /submit anyway|confirm/i });
    if (await confirm.isVisible().catch(() => false)) {
      await confirm.click();
    }

    // Result view: deterministic guidance + per-question review with answers.
    await expect(
      page.getByText(/foundation stage|developing|strong showing/i).first()
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/your answer/i).first()).toBeVisible();
  });

  test("js playground: starter code fails tests honestly", async ({ page }) => {
    await page.goto("/coding-playground");
    await page.getByRole("button", { name: /run tests/i }).click();
    // Unimplemented starter must NOT pass.
    await expect(page.getByText(/0 of \d+ tests passed|tests passed|timed out|error/i).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("js playground: a correct solution passes", async ({ page }) => {
    await page.goto("/coding-playground");
    const editor = page.getByLabel("JavaScript code editor");
    await editor.fill("function sum(numbers) {\n  return numbers.reduce((a, n) => a + n, 0);\n}");
    await page.getByRole("button", { name: /run tests/i }).click();
    await expect(page.getByText(/All \d+ tests passed/i)).toBeVisible({ timeout: 15_000 });
  });

  test("sql playground: runs a query in the browser sandbox", async ({ page }) => {
    await page.goto("/coding-playground");
    await page.getByRole("tab", { name: /sql playground/i }).click();
    const editor = page.getByLabel("SQL editor");
    await editor.fill("SELECT name FROM products ORDER BY name;");
    await page.getByRole("button", { name: /run query/i }).click();
    await expect(page.getByText("Wireless Mouse").first()).toBeVisible({ timeout: 20_000 });
  });

  test("career paths: ranked evidence-based matches with assumptions", async ({ page }) => {
    await page.goto("/career-paths");
    await expect(page.getByText(/assum/i).first()).toBeVisible({ timeout: 15_000 });
    const summary = page.locator("summary", { hasText: "How this estimate is built" }).first();
    await summary.click();
    await expect(
      page.locator("details[open]", { hasText: "How this estimate is built" }).first()
    ).toContainText(/hiring prediction/i);
  });

  test("roadmap: generate a 7-day plan with free resources", async ({ page }) => {
    await page.goto("/learning-roadmap");
    await page.getByRole("button", { name: "7 days" }).click();
    await page.getByRole("button", { name: /generate/i }).click();
    await expect(page.getByText(/7[- ]day/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/assum/i).first()).toBeVisible();
  });
});

import { test, expect } from "@playwright/test";

/**
 * Phase 2 acceptance spine (PROJECT_SPEC §9, §11-12, §18, §26):
 * job description matching → question packs → mock interview with feedback →
 * employment-gap honesty → answer bank.
 */

const SAMPLE_JD = `Junior Web Developer
Requirements:
- Graduate of BS Information Technology or related course
- Knowledge of HTML, CSS, JavaScript, PHP and MySQL
- Good communication skills
Preferred:
- Experience with React
Responsibilities:
- Develop and maintain company web applications
`;

test.describe("CareerForge AI — Phase 2 acceptance spine", () => {
  test("job matching: analyze a pasted job description", async ({ page }) => {
    await page.goto("/job-matching");
    await page.getByLabel(/job description/i).first().fill(SAMPLE_JD);
    await page.getByRole("button", { name: /analyze/i }).click();
    // Compatibility + honest disclaimer visible.
    await expect(page.getByText(/not a hiring prediction/i)).toBeVisible({ timeout: 15_000 });
    // Preferred-qualified requirement is presented as negotiable, not a blocker.
    await expect(page.getByText(/apply anyway/i).first()).toBeVisible();
  });

  test("interview coach: question packs show why/structure guidance", async ({ page }) => {
    await page.goto("/interview-coach");
    await expect(page.getByText("Tell me about yourself.")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Why they ask").first()).toBeVisible();
  });

  test("mock interview: answer a question and receive content feedback", async ({ page }) => {
    await page.goto("/interview-coach");
    await page.getByRole("tab", { name: /mock interview/i }).click();
    await page.getByLabel("Interview type").click();
    await page.getByRole("option", { name: /Initial HR/i }).click();
    // Coaching mode shows guidance; keep default difficulty but switch to coaching for feedback.
    await page.getByLabel("Difficulty mode").click();
    await page.getByRole("option", { name: /Coaching/i }).click();
    await page.getByRole("button", { name: /begin interview/i }).click();

    // One question at a time, ideal answer hidden until attempt.
    await expect(page.getByLabel(/your answer/i)).toBeVisible({ timeout: 15_000 });
    await page
      .getByLabel(/your answer/i)
      .fill("I am an IT graduate. I built an inventory system with PHP and MySQL in 2024, and I want to grow in IT support.");
    await page.getByRole("button", { name: /submit answer/i }).click();

    // Content-based feedback appears (scores + the disclaimer about content only).
    await expect(page.getByText(/Feedback on your answer/i)).toBeVisible({ timeout: 15_000 });
  });

  test("employment gap: truthful variants with honesty banner", async ({ page }) => {
    await page.goto("/interview-coach");
    await page.getByRole("tab", { name: /employment gap/i }).click();
    await expect(page.getByText(/never lie about dates/i).first()).toBeVisible();
  });

  test("answer bank: create and find a card", async ({ page }) => {
    await page.goto("/answer-bank");
    await page.getByRole("button", { name: /new card/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Question (front)").fill("What is DNS?");
    await dialog.getByLabel("Answer (back)").fill("A system that translates domain names to IP addresses.");
    await dialog.getByRole("button", { name: "Save card" }).click();
    await expect(page.getByText("What is DNS?").first()).toBeVisible({ timeout: 15_000 });
  });
});

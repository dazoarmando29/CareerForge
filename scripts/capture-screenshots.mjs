/**
 * Capture app screenshots for the GitHub Pages homepage.
 * Run with the dev or production server on localhost:3000:
 *   node scripts/capture-screenshots.mjs
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "docs", "assets");
fs.mkdirSync(OUT, { recursive: true });

const PAGES = [
  { url: "/", file: "dashboard.png", wait: "What should I do today?" },
  { url: "/resume-studio", file: "resume-studio.png", wait: "Live preview" },
  { url: "/job-matching", file: "job-matching.png", wait: "job description" },
  { url: "/interview-coach", file: "interview-coach.png", wait: "Question packs" },
  { url: "/technical-assessments", file: "assessments.png", wait: "IT Support" },
  { url: "/coding-playground", file: "coding.png", wait: "JavaScript" },
  { url: "/career-paths", file: "career-paths.png", wait: "compatibility|Career" },
  { url: "/mentor", file: "mentor.png", wait: "mentor" },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });

for (const p of PAGES) {
  try {
    await page.goto(`http://localhost:3000${p.url}`, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT, p.file), fullPage: false });
    console.log(`captured ${p.file}`);
  } catch (err) {
    console.log(`FAILED ${p.file}: ${err.message.slice(0, 120)}`);
  }
}

await browser.close();

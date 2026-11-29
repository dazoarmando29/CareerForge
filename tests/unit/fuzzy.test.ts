/**
 * Unit tests for the command palette fuzzy matcher:
 * src/lib/search/fuzzy.ts (fuzzyScore, searchItems).
 */
import { describe, it, expect } from "vitest";
import { fuzzyScore, searchItems } from "@/lib/search/fuzzy";

// ---------------------------------------------------------------------------
// fuzzyScore
// ---------------------------------------------------------------------------

describe("fuzzyScore", () => {
  it("scores an exact match above a scattered subsequence", () => {
    const exact = fuzzyScore("react", "react");
    const subsequence = fuzzyScore("react", "Really Excited About Coffee Team");
    expect(exact).toBeGreaterThan(0);
    expect(subsequence).toBeGreaterThan(0);
    expect(exact).toBeGreaterThan(subsequence);
  });

  it("scores a contiguous substring above a scattered subsequence", () => {
    const substring = fuzzyScore("res", "resume");
    const scattered = fuzzyScore("res", "ravens eat soup");
    expect(substring).toBeGreaterThan(scattered);
  });

  it("is case-insensitive in both directions", () => {
    expect(fuzzyScore("RESUME", "resume")).toBeGreaterThan(0);
    expect(fuzzyScore("resume", "RESUME")).toBeGreaterThan(0);
    expect(fuzzyScore("ReSuMe", "rEsUmE")).toBe(fuzzyScore("resume", "resume"));
  });

  it("rewards word starts over mid-word matches", () => {
    const wordStarts = fuzzyScore("jd", "Job Discovery");
    const midWord = fuzzyScore("jd", "jazzed dj");
    expect(wordStarts).toBeGreaterThan(0);
    expect(midWord).toBeGreaterThan(0);
    expect(wordStarts).toBeGreaterThan(midWord);
  });

  it("rewards contiguous runs over spread-out matches", () => {
    expect(fuzzyScore("api", "api routes")).toBeGreaterThan(fuzzyScore("api", "a project inside"));
  });

  it("returns 0 when the query is not a subsequence of the target", () => {
    expect(fuzzyScore("xyz", "resume")).toBe(0);
  });

  it("returns 0 when the query is longer than the target", () => {
    expect(fuzzyScore("resumes", "res")).toBe(0);
    expect(fuzzyScore("abc", "")).toBe(0);
  });

  it("matches everything with an empty query at the lowest positive score", () => {
    expect(fuzzyScore("", "anything")).toBeGreaterThan(0);
    expect(fuzzyScore("   ", "anything")).toBeGreaterThan(0);
    expect(fuzzyScore("", "anything")).toBeLessThan(fuzzyScore("a", "anything"));
  });
});

// ---------------------------------------------------------------------------
// searchItems
// ---------------------------------------------------------------------------

describe("searchItems", () => {
  const words = ["AI Mentor", "Applied Internship", "Daily Journal", "Quarterly Review"];
  const byWord = (word: string) => [word];

  it("sorts results by score descending", () => {
    const results = searchItems("ai", words, byWord);
    expect(results.length).toBe(words.length);
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
    expect(results[0].item).toBe("AI Mentor");
  });

  it("respects the limit and keeps the best matches", () => {
    const items = ["Alpha", "Beta", "Gamma", "Avocado"];
    const results = searchItems("a", items, byWord, 2);
    expect(results).toHaveLength(2);
    expect(results.map((r) => r.item)).toEqual(["Alpha", "Avocado"]);
  });

  it("returns every match when no limit is given", () => {
    expect(searchItems("a", ["Alpha", "Beta", "Gamma"], byWord)).toHaveLength(3);
  });

  it("scores an item by its best-matching key", () => {
    const items = [{ title: "zzz", subtitle: "react developer" }];
    const results = searchItems("react", items, (item) => [item.title, item.subtitle]);
    expect(results).toHaveLength(1);
    expect(results[0].score).toBe(fuzzyScore("react", "react developer"));
  });

  it("drops items that do not match at all", () => {
    const results = searchItems("xyz", words, byWord);
    expect(results).toEqual([]);
  });

  it("returns all items for an empty query", () => {
    const results = searchItems("", words, byWord);
    expect(results).toHaveLength(words.length);
  });
});

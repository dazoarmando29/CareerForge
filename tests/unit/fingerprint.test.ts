import { describe, expect, it } from "vitest";
import { planDedupe, resumeFingerprint, type DedupeCandidate } from "@/lib/resume/fingerprint";
import { parseResumeDocument, emptySection, type ResumeDocument } from "@/types/resume";

function docWith(name: string, skill: string): ResumeDocument {
  return parseResumeDocument({
    contact: { fullName: name, email: "a@b.com" },
    sections: [
      {
        ...emptySection("skills", "Technical Skills"),
        items: [{ id: "s1", name: skill, level: "", category: "" }],
      },
    ],
  });
}

function row(id: number, over: Partial<DedupeCandidate> = {}): DedupeCandidate {
  return {
    id,
    title: `Resume ${id}`,
    fingerprint: "same",
    isPrimary: false,
    updatedAt: 1000 + id,
    ...over,
  };
}

describe("resumeFingerprint", () => {
  it("matches for identical content despite different titles/ids", () => {
    const a = docWith("Armando Dazo", "C#");
    const b = docWith("Armando Dazo", "C#");
    expect(resumeFingerprint(a)).toBe(resumeFingerprint(b));
  });

  it("is case/format insensitive to trivial noise (whitespace, case)", () => {
    const a = docWith("Armando  Dazo", "C#");
    const b = docWith("armando dazo", "C#");
    expect(resumeFingerprint(a)).toBe(resumeFingerprint(b));
  });

  it("matches even when internal item ids differ (fresh imports)", () => {
    const a = parseResumeDocument({
      contact: { fullName: "Armando Dazo", email: "a@b.com" },
      sections: [
        {
          ...emptySection("skills", "Technical Skills"),
          items: [{ id: "random_one", name: "C#", level: "", category: "" }],
        },
      ],
    });
    const b = parseResumeDocument({
      contact: { fullName: "Armando Dazo", email: "a@b.com" },
      sections: [
        {
          ...emptySection("skills", "Technical Skills"),
          items: [{ id: "zzz_other_id", name: "C#", level: "", category: "" }],
        },
      ],
    });
    expect(resumeFingerprint(a)).toBe(resumeFingerprint(b));
  });

  it("differs when content actually differs", () => {
    expect(resumeFingerprint(docWith("Armando", "C#"))).not.toBe(resumeFingerprint(docWith("Armando", "Python")));
    expect(resumeFingerprint(docWith("Armando", "C#"))).not.toBe(resumeFingerprint(docWith("Someone Else", "C#")));
  });
});

describe("planDedupe", () => {
  it("keeps one copy per identical content and removes the rest", () => {
    const plan = planDedupe([row(1), row(2), row(3), row(10, { fingerprint: "other" })]);
    // Same-content group keeps the most recently updated (id 3).
    expect(plan.keep.map((r) => r.id).sort((a, b) => a - b)).toEqual([3, 10]);
    expect(plan.remove.map((r) => r.id).sort((a, b) => a - b)).toEqual([1, 2]);
    expect(plan.groupsCollapsed).toBe(1);
  });

  it("prefers the primary copy, then the most recently updated", () => {
    const plan = planDedupe([
      row(1, { updatedAt: 5000 }),
      row(2, { isPrimary: true, updatedAt: 100 }),
      row(3, { updatedAt: 4000 }),
    ]);
    expect(plan.keep.map((r) => r.id)).toEqual([2]);
    expect(plan.remove.map((r) => r.id).sort()).toEqual([1, 3]);
  });

  it("is a no-op when every resume is unique", () => {
    const plan = planDedupe([
      row(1, { fingerprint: "a" }),
      row(2, { fingerprint: "b" }),
    ]);
    expect(plan.remove).toHaveLength(0);
    expect(plan.keep).toHaveLength(2);
    expect(plan.groupsCollapsed).toBe(0);
  });

  it("handles empty input", () => {
    const plan = planDedupe([]);
    expect(plan.keep).toHaveLength(0);
    expect(plan.remove).toHaveLength(0);
  });
});

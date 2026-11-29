import { describe, expect, it } from "vitest";
import { buildGapVariants, suggestAnswer } from "@/lib/interview/answers";
import { questionById } from "@/lib/interview/question-bank";
import type { ProfileDto } from "@/types/profile";

const profile: ProfileDto = {
  id: 1,
  fullName: "Juan Dela Cruz",
  email: "j@example.com",
  phone: null,
  location: null,
  educationLevel: "BS Information Technology",
  courseDegree: "BS Information Technology",
  graduationDate: "2024-06",
  workExperienceYears: 0,
  internships: [],
  employmentHistory: [],
  employmentStatus: "unemployed",
  employmentGapMonths: 12,
  technicalSkills: ["HTML", "MySQL"],
  softSkills: [],
  certifications: ["Google IT Support Certificate"],
  personalProjects: ["an inventory system capstone"],
  preferredRoles: ["IT Support Specialist"],
  preferredIndustries: [],
  expectedSalaryMin: null,
  expectedSalaryMax: null,
  currency: "PHP",
  workArrangement: null,
  preferredLocation: null,
  englishConfidence: 3,
  studyHoursPerDay: 2,
  portfolioUrl: null,
  githubUrl: null,
  linkedinUrl: null,
  professionalSummary: null,
  onboardedAt: 1,
  aiConsent: false,
  aiConsentAt: null,
};

describe("suggestAnswer (honest profile-grounded examples)", () => {
  it("builds an introduction from real profile fields only", () => {
    const suggestion = suggestAnswer(profile, questionById("intro-tell-me")!);
    expect(suggestion.text).toBeTruthy();
    expect(suggestion.text).toContain("BS Information Technology");
    expect(suggestion.text).toContain("HTML");
    // It must never claim work experience the profile does not have.
    expect(suggestion.text?.toLowerCase()).not.toContain("years of experience");
  });

  it("refuses to fabricate when evidence is missing", () => {
    const suggestion = suggestAnswer(profile, questionById("challenging-project")!);
    expect(suggestion.text).toBeNull();
    expect(suggestion.missingEvidence.length).toBeGreaterThan(0);
  });

  it("gap questions are never answered with invented facts", () => {
    const suggestion = suggestAnswer(profile, questionById("gap-duration")!);
    expect(suggestion.text).toBeNull();
    expect(suggestion.missingEvidence.join(" ")).toMatch(/truthfully/i);
  });

  it("without a profile it asks for the profile instead of guessing", () => {
    const suggestion = suggestAnswer(null, questionById("intro-tell-me")!);
    expect(suggestion.text).toBeNull();
    expect(suggestion.missingEvidence.join(" ")).toMatch(/profile/i);
  });
});

describe("buildGapVariants (truthful-only employment gap answers)", () => {
  const variants = buildGapVariants({
    gapMonths: 12,
    activities: ["self-studied web development", "helped with family responsibilities"],
    learnedSkills: ["HTML", "CSS"],
    targetRole: "IT Support Specialist",
    currentStep: "building a portfolio project",
  });

  it("produces the four required variants", () => {
    expect(variants.map((v) => v.id)).toEqual(["short", "corporate", "detailed", "conversational"]);
  });

  it("uses only the provided real activities", () => {
    for (const v of variants) {
      expect(v.text).toContain("self-studied web development");
      expect(v.text).not.toContain("freelance client");
    }
  });

  it("marks placeholders when the user has not supplied facts", () => {
    const empty = buildGapVariants({
      gapMonths: 12,
      activities: [],
      learnedSkills: [],
      targetRole: null,
      currentStep: "",
    });
    for (const v of empty) {
      expect(v.text).toMatch(/\[.*\]/); // visible placeholders, never invented content
      expect(v.missingEvidence.length).toBeGreaterThan(0);
    }
  });

  it("never instructs the user to lie", () => {
    for (const v of variants) {
      expect(v.text.toLowerCase()).not.toMatch(/say you (worked|were employed)|fake|invent/);
    }
  });
});

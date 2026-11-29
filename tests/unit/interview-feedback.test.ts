import { describe, expect, it } from "vitest";
import { scoreAnswer, summarizeSession, detectStar, relevanceScore } from "@/lib/interview/feedback";
import { questionById, gapQuestions, questionsForType, QUESTION_BANK } from "@/lib/interview/question-bank";
import type { BankQuestion } from "@/types/interview";

const question: BankQuestion = questionById("challenging-project")!;

describe("question bank", () => {
  it("includes every core spec question family", () => {
    const ids = QUESTION_BANK.map((q) => q.id);
    expect(ids).toContain("intro-tell-me");
    expect(ids).toContain("why-hire-you");
    expect(ids).toContain("gap-duration");
    expect(ids).toContain("salary-expectation");
  });

  it("every question carries why/evaluating/structure guidance", () => {
    for (const q of QUESTION_BANK) {
      expect(q.whyAsked.length).toBeGreaterThan(10);
      expect(q.evaluating.length).toBeGreaterThan(10);
      expect(q.answerStructure.length).toBeGreaterThan(10);
    }
  });

  it("gap questions are flagged for the employment-gap module", () => {
    const gaps = gapQuestions();
    expect(gaps.length).toBeGreaterThanOrEqual(3);
    for (const q of gaps) expect(q.gapRelated).toBe(true);
  });

  it("fills short interview types with related questions", () => {
    expect(questionsForType("panel", 8).length).toBeGreaterThan(1);
    expect(questionsForType("technical", 8).length).toBeGreaterThan(1);
  });
});

describe("detectStar", () => {
  it("detects situation, action and result signals", () => {
    const star = detectStar(
      "When I did my capstone, I built an inventory system with PHP. As a result, the team passed the defense."
    );
    expect(star.hasSituation).toBe(true);
    expect(star.hasAction).toBe(true);
    expect(star.hasResult).toBe(true);
  });

  it("returns false signals for non-answers", () => {
    const star = detectStar("yes");
    expect(star.hasAction).toBe(false);
    expect(star.hasResult).toBe(false);
  });
});

describe("scoreAnswer", () => {
  it("scores an empty answer at zero relevance", () => {
    const feedback = scoreAnswer(question, "");
    expect(feedback.scores.relevance).toBe(0);
    expect(feedback.followUp).toBeNull();
  });

  it("rewards concrete, structured answers over vague ones", () => {
    const strong = scoreAnswer(
      question,
      "During my capstone in 2024, I built an inventory management system with PHP and MySQL. My task was the reporting module. I wrote 12 SQL queries and tested every screen. As a result, our group passed the final defense with 92 percent."
    );
    const weak = scoreAnswer(question, "it was okay, we did stuff");
    expect(strong.scores.specificity).toBeGreaterThan(weak.scores.specificity);
    expect(strong.scores.structure).toBeGreaterThan(weak.scores.structure);
  });

  it("challenges vague answers with a follow-up probe", () => {
    const feedback = scoreAnswer(question, "I worked on a project with my group and it went fine.");
    expect(feedback.followUp).toBeTruthy();
  });

  it("never invents improved answers deterministically", () => {
    const feedback = scoreAnswer(question, "I built a website for my class with HTML and CSS in 2023.");
    expect(feedback.improvedAnswer).toBeNull();
  });

  it("penalizes unprofessional markers", () => {
    const feedback = scoreAnswer(question, "lol whatever, dunno, we kinda did stuff haha 😂");
    expect(feedback.scores.professionalism).toBeLessThan(70);
  });

  it("relevanceScore rewards topical overlap", () => {
    const high = relevanceScore(question, "The challenging project was my capstone project with a deadline.");
    const low = relevanceScore(question, "I like pizza and movies.");
    expect(high).toBeGreaterThan(low);
  });
});

describe("summarizeSession", () => {
  it("averages scores and lists study topics for weak dimensions", () => {
    const f1 = scoreAnswer(question, "short");
    const f2 = scoreAnswer(question, "also short");
    const report = summarizeSession([f1, f2]);
    expect(report.overallScore).toBeGreaterThanOrEqual(0);
    expect(report.overallScore).toBeLessThanOrEqual(100);
    expect(report.studyTopics.length).toBeGreaterThan(0);
    expect(report.disclaimer).toMatch(/not a hiring verdict/i);
    expect(report.strongest.length).toBeLessThanOrEqual(2);
    expect(report.priorityPractice.length).toBeLessThanOrEqual(2);
  });

  it("is defined (no NaN) for empty input", () => {
    const report = summarizeSession([]);
    expect(Number.isFinite(report.overallScore)).toBe(true);
  });
});

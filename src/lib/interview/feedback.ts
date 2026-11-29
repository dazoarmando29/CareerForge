/**
 * Deterministic interview-answer feedback (PROJECT_SPEC §12).
 * Scores the CONTENT of answers only — never personality, intelligence,
 * emotional state, accent, or voice characteristics (explicit spec rule).
 * Heuristics are transparent and documented; optional AI enrichment can be
 * layered on top elsewhere and is always labeled.
 */
import type { AnswerFeedback, FeedbackScores } from "@/types/interview";
import type { BankQuestion } from "@/types/interview";
import { clamp, tokenize } from "@/lib/utils";

const FILLER_WORDS = ["um", "uh", "like", "actually", "basically", "you know", "sort of", "kind of"];

function sentenceCount(text: string): number {
  return text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean).length;
}

function avgSentenceLength(text: string): number {
  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length === 0) return 0;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words / sentences.length;
}

/** STAR structure detection: does the answer contain story scaffolding? */
export function detectStar(text: string): { hasSituation: boolean; hasAction: boolean; hasResult: boolean } {
  const lower = text.toLowerCase();
  const situation = /\b(when|while|during|at (my|the|school|university|internship)|we were|there was|the project)\b/.test(lower);
  const action = /\b(i (built|created|made|wrote|fixed|handled|led|organized|tested|documented|learned|designed|managed|set up|resolved|improved|studied|practiced|developed|automated|diagnosed))\b/.test(lower);
  const result = /\b(result|as a result|ended up|finally|completed|finished|passed|shipped|launched|worked|solved|learned that|in the end)\b/.test(lower);
  return { hasSituation: situation, hasAction: action, hasResult: result };
}

/** Relevance: overlap between the answer and the question's key concepts. */
export function relevanceScore(question: BankQuestion, answer: string): number {
  const qTokens = new Set(tokenize(question.questionText + " " + question.category));
  const aTokens = new Set(tokenize(answer));
  if (qTokens.size === 0) return 50;
  let hits = 0;
  for (const t of qTokens) if (aTokens.has(t)) hits += 1;
  const coverage = hits / qTokens.size;
  // Category-specific concept bonuses.
  const lower = answer.toLowerCase();
  let bonus = 0;
  if (question.category === "gap" && /\b(gap|months?|year|away|between|during that time)\b/.test(lower)) bonus += 0.2;
  if (question.category === "technical" && /\b(because|step|first|then|verify|test|example)\b/.test(lower)) bonus += 0.15;
  return clamp(Math.round((coverage + bonus) * 100), 0, 100);
}

export function scoreAnswer(question: BankQuestion, answer: string): AnswerFeedback {
  const text = answer.trim();
  const words = text.split(/\s+/).filter(Boolean);
  const sentences = sentenceCount(text);
  const star = detectStar(text);

  // Relevance
  const relevance = text.length === 0 ? 0 : relevanceScore(question, text);

  // Clarity: reasonable sentence length, adequate length, low filler density
  const avgLen = avgSentenceLength(text);
  const fillerCount = FILLER_WORDS.reduce((n, f) => n + (text.toLowerCase().match(new RegExp(`\\b${f}\\b`, "g"))?.length ?? 0), 0);
  const fillerDensity = words.length > 0 ? fillerCount / words.length : 0;
  let clarity = 50;
  if (text.length > 0) {
    clarity = 70;
    if (avgLen > 8 && avgLen < 28) clarity += 15;
    if (avgLen >= 28) clarity -= 15;
    if (words.length < 15) clarity -= 25; // far too short to answer anything
    if (words.length >= 30 && words.length <= 220) clarity += 10;
    if (words.length > 320) clarity -= 10;
    clarity -= Math.round(fillerDensity * 200);
  }
  clarity = clamp(clarity, 0, 100);

  // Grammar: capitalization, punctuation, repeated words
  let grammar = text.length === 0 ? 0 : 75;
  if (text.length > 0) {
    if (/^[a-z]/.test(text)) grammar -= 10;
    if (/\b(\w+)\s+\1\b/i.test(text)) grammar -= 8;
    if (!/[.!?]/.test(text)) grammar -= 10;
    if (sentences > 0 && text.split(/[.!?]+/).some((s) => s.trim().split(/\s+/).length > 45)) grammar -= 10;
  }
  grammar = clamp(grammar, 0, 100);

  // Professionalism: no slang/emoji/all-caps, no defensiveness markers
  let professionalism = text.length === 0 ? 0 : 80;
  if (text.length > 0) {
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) professionalism -= 15;
    if (text === text.toUpperCase() && text.length > 20) professionalism -= 20;
    if (/\b(dunno|gonna|wanna|kinda|lol|omg)\b/i.test(text)) professionalism -= 15;
    if (/\b(stupid|idiot|hate)\b/i.test(text)) professionalism -= 10;
  }
  professionalism = clamp(professionalism, 0, 100);

  // Structure: STAR signals + multi-sentence flow
  let structure = text.length === 0 ? 0 : 45;
  if (star.hasSituation) structure += 15;
  if (star.hasAction) structure += 20;
  if (star.hasResult) structure += 20;
  if (sentences >= 3) structure += 5;
  structure = clamp(structure, 0, 100);

  // Specificity: concrete numbers, named tools, "for example"
  const hasNumbers = /\d/.test(text);
  const hasExample = /\b(for example|for instance|specifically|in my (project|internship|class))\b/i.test(text);
  const toolMentions = (text.match(/\b(SQL|HTML|CSS|JavaScript|Python|Java|Excel|Git|Windows|Linux|network|ticket|test case)\b/gi) ?? []).length;
  let specificity = text.length === 0 ? 0 : 40;
  if (hasNumbers) specificity += 20;
  if (hasExample) specificity += 20;
  specificity += Math.min(20, toolMentions * 7);
  specificity = clamp(specificity, 0, 100);

  // Communication: blends clarity + structure + engagement (length appropriate)
  const communication = clamp(Math.round(clarity * 0.4 + structure * 0.35 + professionalism * 0.25), 0, 100);

  const scores: FeedbackScores = {
    relevance,
    clarity,
    grammar,
    professionalism,
    structure,
    specificity,
    communication,
  };

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (relevance >= 70) strengths.push("Your answer stays on the topic asked.");
  else improvements.push("Answer the exact question first, then add context.");
  if (star.hasAction) strengths.push("You describe concrete actions you took.");
  else improvements.push("State explicitly what YOU did (e.g. \"I built…\", \"I handled…\").");
  if (star.hasResult) strengths.push("You include an outcome or lesson.");
  else improvements.push("Close with the result or what you learned — even a small outcome counts.");
  if (hasNumbers) strengths.push("You include specific figures, which makes claims credible.");
  else if (question.category !== "gap") {
    improvements.push("Add real specifics (how many, how long, how much) — use only true numbers.");
  }
  if (clarity < 60) improvements.push("Shorten sentences and remove filler words (um, like, basically).");
  if (grammar < 60) improvements.push("Review basic punctuation and capitalization before the interview.");
  if (words.length < 15) improvements.push("Give a fuller answer (aim for 3–6 sentences for most questions).");

  // Follow-up probe: the interviewer challenges the weakest dimension.
  let followUp: string | null = null;
  if (words.length > 0) {
    if (specificity < 55) followUp = "Can you give me a specific example of that?";
    else if (!star.hasResult) followUp = "What was the result of that — what happened in the end?";
    else if (relevance < 55) followUp = "Let me rephrase: [the question again, more narrowly].";
    else if (question.followUps.length > 0) followUp = question.followUps[0];
    else followUp = "Could you elaborate on the part you consider most important?";
  }

  return {
    questionId: question.id,
    questionText: question.questionText,
    userAnswer: text,
    scores,
    strengths,
    improvements,
    improvedAnswer: null, // AI-only feature; deterministic engine never rewrites answers
    followUp,
  };
}

export function summarizeSession(
  questionFeedback: AnswerFeedback[],
  disclaimer = "Scores are transparent content heuristics, not a hiring verdict and not an assessment of personality, intelligence, or voice."
) {
  const avg = (pick: (s: FeedbackScores) => number): number =>
    questionFeedback.length === 0
      ? 0
      : Math.round(questionFeedback.reduce((sum, f) => sum + pick(f.scores), 0) / questionFeedback.length);

  const scores: FeedbackScores = {
    relevance: avg((s) => s.relevance),
    clarity: avg((s) => s.clarity),
    grammar: avg((s) => s.grammar),
    professionalism: avg((s) => s.professionalism),
    structure: avg((s) => s.structure),
    specificity: avg((s) => s.specificity),
    communication: avg((s) => s.communication),
  };
  const overallScore = Math.round(
    (scores.relevance + scores.clarity + scores.structure + scores.specificity + scores.communication) / 5
  );

  const ranked = [...questionFeedback].sort(
    (a, b) =>
      (b.scores.relevance + b.scores.structure + b.scores.specificity) -
      (a.scores.relevance + a.scores.structure + a.scores.specificity)
  );

  const studyTopics: string[] = [];
  if (scores.structure < 60) studyTopics.push("STAR method (Situation, Task, Action, Result)");
  if (scores.specificity < 60) studyTopics.push("Adding concrete examples and figures to answers");
  if (scores.clarity < 60) studyTopics.push("Concise speaking: short sentences, fewer filler words");
  if (scores.grammar < 60) studyTopics.push("Basic written English for interview answers");
  if (scores.relevance < 60) studyTopics.push("Listening carefully and answering the exact question");

  return {
    overallScore,
    scores,
    strongest: ranked.slice(0, 2).map((f) => `${f.questionText} — ${f.userAnswer.slice(0, 80)}…`),
    weakest: ranked.slice(-2).reverse().map((f) => f.questionText),
    improvedExamples: [], // filled by AI enrichment only
    studyTopics,
    priorityPractice: ranked.slice(-2).reverse().map((f) => f.questionText),
    disclaimer,
  };
}

/**
 * Deterministic assessment grading (PROJECT_SPEC §13).
 * Objective answer keys only — no AI grading of correctness. Written
 * reflection uses self-check lists instead of fabricated scores.
 */
import type {
  AssessmentBank,
  AttemptResult,
  GradedQuestion,
  ObjectiveQuestion,
} from "@/types/assessment";
import { clamp } from "@/lib/utils";

export function gradeAttempt(
  bank: AssessmentBank,
  answers: Record<string, number | null>
): AttemptResult {
  const graded: GradedQuestion[] = [];
  const revisionItems: AttemptResult["revisionItems"] = [];

  for (const question of bank.questions) {
    const selected = answers[question.id] ?? null;
    const correct = selected === question.correctIndex;
    graded.push({
      questionId: question.id,
      topic: question.topic,
      prompt: question.prompt,
      selectedIndex: selected,
      correctIndex: question.correctIndex,
      correct,
      explanation: question.explanation,
    });
    if (!correct) {
      revisionItems.push({
        topic: question.topic,
        prompt: question.prompt,
        correctAnswer: question.options[question.correctIndex],
        explanation: question.explanation,
      });
    }
  }

  const totalQuestions = bank.questions.length;
  const correctCount = graded.filter((g) => g.correct).length;
  const score = totalQuestions > 0 ? clamp(Math.round((correctCount / totalQuestions) * 100), 0, 100) : 0;

  // Per-topic scores drive skill-gap analysis and the learning roadmap.
  const byTopic = new Map<string, { correct: number; total: number }>();
  for (const g of graded) {
    const entry = byTopic.get(g.topic) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (g.correct) entry.correct += 1;
    byTopic.set(g.topic, entry);
  }
  const topicScores = [...byTopic.entries()].map(([topic, s]) => ({
    topic,
    score: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    correct: s.correct,
    total: s.total,
  }));

  const weakTopics = topicScores.filter((t) => t.score < 60).map((t) => t.topic);
  const guidance =
    totalQuestions === 0
      ? "No questions in this bank yet."
      : score >= 80
        ? `Strong showing (${correctCount}/${totalQuestions}).${weakTopics.length > 0 ? ` Still review: ${weakTopics.join(", ")}.` : " Move to harder material or a new track."}`
        : score >= 50
          ? `Developing (${correctCount}/${totalQuestions}). Focus your revision on: ${weakTopics.join(", ") || "the missed questions"}.`
          : `Foundation stage (${correctCount}/${totalQuestions}). Start with the beginner material for: ${weakTopics.join(", ") || "this track"} — the revision bank below has your missed items.`;

  return { score, totalQuestions, correctCount, graded, revisionItems, topicScores, guidance };
}

/** Group revision items into study topics (used by the roadmap generator). */
export function weakTopicsFromAttempts(attempts: AttemptResult[]): string[] {
  const counts = new Map<string, number>();
  for (const a of attempts) {
    for (const item of a.revisionItems) {
      counts.set(item.topic, (counts.get(item.topic) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([topic]) => topic);
}

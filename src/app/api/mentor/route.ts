import { NextRequest, NextResponse } from "next/server";
import { desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  assessmentAttempt,
  interviewFeedback,
  jobApplication,
  resume,
  resumeAnalysis,
  userProfile,
} from "@/db/schema";
import { advise, type MentorEvidence } from "@/lib/mentor/advisor";
import { computeReadiness, activityScore } from "@/lib/scoring/readiness";
import { runAiJob, AiJobError } from "@/lib/ai/runner";
import { SYSTEM_GUARDRAILS, wrapUntrusted } from "@/lib/ai/prompts";
import { parseJsonArray } from "@/lib/utils";
import { z as zod } from "zod";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export const runtime = "nodejs";
export const maxDuration = 90;

const messageSchema = z.object({
  message: z.string().min(2).max(2000),
  history: z
    .array(z.object({ role: z.enum(["user", "mentor"]), text: z.string().max(4000) }))
    .max(10)
    .default([]),
  /** Let the AI layer answer when configured (default true). */
  useAi: z.boolean().default(true),
});

const aiAnswerSchema = zod.object({
  answer: z.string(),
  evidenceUsed: z.array(z.string()).default([]),
  nextActions: z.array(z.string()).default([]),
});

/** Assemble the mentor's authorized context from the user's real records. */
async function buildEvidence(): Promise<MentorEvidence> {
  const [profile] = await db.select().from(userProfile).limit(1);
  const resumes = await db.select().from(resume).where(isNull(resume.archivedAt));
  const analyses = await db.select().from(resumeAnalysis).orderBy(desc(resumeAnalysis.createdAt));
  const applications = await db.select().from(jobApplication);
  const feedbacks = await db.select().from(interviewFeedback);
  const attempts = await db.select().from(assessmentAttempt);

  const latestAnalysis = analyses[0] ?? null;
  const active = applications.filter((a) => !a.archivedAt);
  const now = Date.now();

  const assessmentTopics: Array<{ topic: string; score: number }> = [];
  for (const attempt of attempts) {
    try {
      const parsed = JSON.parse(attempt.answers) as { topicScores?: Array<{ topic: string; score: number }> };
      for (const t of parsed.topicScores ?? []) {
        const existing = assessmentTopics.find((x) => x.topic === t.topic);
        if (existing) existing.score = Math.min(existing.score, t.score);
        else assessmentTopics.push({ topic: t.topic, score: t.score });
      }
    } catch {
      // ignore malformed rows
    }
  }

  const activity = activityScore({
    applications: active.filter((a) => a.status !== "Interested").length,
    interviews: active.filter((a) => ["Technical Interview", "Final Interview", "Offer Received"].includes(a.status)).length,
    researches: 0,
    followUpsDone: active.filter((a) => a.followUpAt && a.followUpAt >= now).length,
  });

  const readiness = computeReadiness({
    resumeQuality: latestAnalysis ? latestAnalysis.overallScore : null,
    technicalSkills: assessmentTopics.length > 0
      ? Math.round(assessmentTopics.reduce((s, t) => s + t.score, 0) / assessmentTopics.length)
      : null,
    interviewPerformance: feedbacks.length > 0
      ? Math.round(feedbacks.reduce((s, f) => s + f.overallScore, 0) / feedbacks.length)
      : null,
    communication: profile?.englishConfidence ? Math.round((profile.englishConfidence / 5) * 100) : null,
    jobSearchActivity: active.length > 0 ? activity : null,
  });

  const profileFields: Array<[string, unknown]> = [
    ["education", profile?.educationLevel],
    ["skills", parseJsonArray<string>(profile?.technicalSkills ?? null, []).length > 0],
    ["preferred roles", parseJsonArray<string>(profile?.preferredRoles ?? null, []).length > 0],
    ["study hours", profile?.studyHoursPerDay],
  ];
  const missing = profileFields.filter(([, v]) => !v).map(([k]) => k);

  return {
    readiness: {
      overall: readiness.overall,
      components: readiness.components.map((c) => ({
        label: c.label,
        score: c.score,
        needsEvidence: c.needsEvidence,
        improvement: c.improvement,
      })),
    },
    resumeScore: latestAnalysis?.overallScore ?? null,
    resumeCriticalIssues: latestAnalysis
      ? (JSON.parse(latestAnalysis.issues) as Array<{ severity: string }>).filter((i) => i.severity === "critical").length
      : 0,
    applications: {
      total: active.length,
      interviews: active.filter((a) => ["Technical Interview", "Final Interview", "Offer Received"].includes(a.status)).length,
      offers: active.filter((a) => a.status === "Offer Received").length,
      overdueFollowUps: active.filter((a) => a.followUpAt && a.followUpAt < now && !["Rejected", "Withdrawn", "Offer Received"].includes(a.status)).length,
      thisWeek: active.filter((a) => a.appliedAt && a.appliedAt >= now - 7 * 86_400_000).length,
    },
    assessmentTopics,
    interviewPerformance: feedbacks.length > 0
      ? Math.round(feedbacks.reduce((s, f) => s + f.overallScore, 0) / feedbacks.length)
      : null,
    profileCompletePct: Math.round(((profileFields.length - missing.length) / profileFields.length) * 100),
    missingProfileFields: missing,
    targetRole: parseJsonArray<string>(profile?.preferredRoles ?? null, [])[0] ?? null,
    studyHoursPerDay: profile?.studyHoursPerDay ?? null,
    employmentGapMonths: profile?.employmentGapMonths ?? null,
    hasPortfolio: false, // portfolio table is separate; absence just shapes advice wording
  };
}

export async function GET() {
  return NextResponse.json({
    starters: [
      "Am I ready to apply for jobs?",
      "What should I study today?",
      "Why might my resume be unsuccessful?",
      "How can I explain my employment gap?",
      "What should I prioritize this week?",
      "Which projects should I build?",
    ],
    contextNote:
      "The mentor answers from your profile, resume analysis, assessment results, interview reports, and application history. With an AI provider configured (and consent given) it can reason more deeply over that same context — the answer says which mode produced it.",
    disclaimer:
      "The mentor gives evidence-based guidance, not guarantees of employment. It never fabricates your experience and it is supportive but direct.",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = messageSchema.parse(body);

    const evidence = await buildEvidence();
    const offline = advise(input.message, evidence);

    // Optional AI enrichment: same authorized context, clearly labeled.
    if (input.useAi) {
      try {
        const prompt = {
          system: `${SYSTEM_GUARDRAILS}\nYou are the CareerForge career mentor: supportive but direct and realistic. Use ONLY the evidence provided. Never guarantee employment. Never fabricate the user's experience.`,
          user: [
            "Answer the user's career question using the evidence below.",
            "Return JSON: {'answer': string, 'evidenceUsed': [string], 'nextActions': [string]}",
            "- 'answer' must be direct and specific (no generic motivation).",
            "- Cite the evidence you used in 'evidenceUsed'.",
            "- Give at most 4 concrete 'nextActions'.",
            "",
            wrapUntrusted("QUESTION", input.message),
            input.history.length > 0
              ? wrapUntrusted("CONVERSATION_SO_FAR", input.history.map((h) => `${h.role}: ${h.text}`).join("\n"))
              : "",
            wrapUntrusted("USER_EVIDENCE", JSON.stringify(evidence, null, 2)),
            "",
            "The built-in offline advisor already produced this answer — improve on it or correct it if the evidence contradicts it:",
            wrapUntrusted("OFFLINE_ANSWER", offline.answer),
          ]
            .filter(Boolean)
            .join("\n"),
        };
        const result = await runAiJob({
          feature: "career-mentor",
          system: prompt.system,
          user: prompt.user,
          schema: aiAnswerSchema,
          transmitsPersonalData: true,
          useCache: false,
        });
        return NextResponse.json({
          mode: "ai",
          answer: result.data.answer,
          evidenceUsed: result.data.evidenceUsed,
          nextActions: result.data.nextActions,
          model: result.model,
          disclaimer:
            "AI answer generated from your own data. Verify anything factual against the app's data pages. No employment outcome is guaranteed.",
        });
      } catch (err) {
        if (err instanceof AiJobError && err.code === "consent-required") {
          // Fall through to the offline answer with an honest note.
          return NextResponse.json({
            ...offline,
            aiSkipped: "AI mode needs your consent (Settings → Privacy). The offline advisor answered instead.",
          });
        }
        return NextResponse.json({
          ...offline,
          aiSkipped: `AI enrichment unavailable: ${err instanceof Error ? err.message : String(err)}`,
        });
      }
    }

    return NextResponse.json(offline);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Mentor request failed: ${message}` }, { status: 400 });
  }
}

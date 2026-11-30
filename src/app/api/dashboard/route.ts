import { NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  assessmentAttempt,
  flashcard,
  interviewFeedback,
  jobApplication,
  resume,
  resumeAnalysis,
  userProfile,
} from "@/db/schema";
import { activityScore, computeReadiness } from "@/lib/scoring/readiness";
import { buildDailyTasks, type DailyContext } from "@/lib/scoring/dailyTasks";
import { analyzeDropOff, buildFunnel, type ApplicationLike } from "@/lib/jobs/tracker";
import { parseJsonArray } from "@/lib/utils";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/**
 * Dashboard aggregation (spec §4): readiness indicator, application stats,
 * upcoming interviews, follow-ups, daily tasks. All figures are computed from
 * real records — no decorative numbers.
 */
export async function GET() {
  try {
    const [profile] = await db.select().from(userProfile).limit(1);
    const resumes = await db.select().from(resume).where(isNull(resume.archivedAt));
    const analyses = await db.select().from(resumeAnalysis).orderBy(desc(resumeAnalysis.createdAt));
    const applications = await db.select().from(jobApplication).orderBy(desc(jobApplication.createdAt));

    const latestAnalysis = analyses[0] ?? null;
    const now = Date.now();
    const in7Days = now + 7 * 86_400_000;
    const weekAgo = now - 7 * 86_400_000;

    const activeApplications = applications.filter((a) => !a.archivedAt);
    const upcomingInterviews = activeApplications
      .filter((a) => a.interviewAt && a.interviewAt >= now && a.interviewAt <= in7Days)
      .sort((a, b) => (a.interviewAt ?? 0) - (b.interviewAt ?? 0));
    const overdueFollowUps = activeApplications.filter(
      (a) => a.followUpAt && a.followUpAt < now && !["Rejected", "Withdrawn", "Offer Received"].includes(a.status)
    );
    const applicationsThisWeek = activeApplications.filter((a) => a.appliedAt && a.appliedAt >= weekAgo).length;

    const appLikes: ApplicationLike[] = applications.map((a) => ({
      id: a.id,
      companyName: a.companyName,
      jobTitle: a.jobTitle,
      status: a.status,
      appliedAt: a.appliedAt,
      createdAt: a.createdAt,
      archivedAt: a.archivedAt,
      followUpAt: a.followUpAt,
      interviewAt: a.interviewAt,
    }));

    const interviewsTotal = activeApplications.filter((a) =>
      ["Technical Interview", "Final Interview", "Offer Received"].includes(a.status)
    ).length;

    // Technical evidence: average of the user's latest assessment attempt per
    // track (null when no assessment has been taken yet).
    const attempts = await db.select().from(assessmentAttempt);
    let technicalSkills: number | null = null;
    if (attempts.length > 0) {
      const latestByTrack = new Map<number, number>();
      for (const a of [...attempts].sort((x, y) => x.createdAt - y.createdAt)) {
        latestByTrack.set(a.assessmentId, a.maxScore > 0 ? Math.round((a.score / a.maxScore) * 100) : 0);
      }
      technicalSkills = Math.round(
        [...latestByTrack.values()].reduce((s, v) => s + v, 0) / (latestByTrack.size || 1)
      );
    }

    // Interview evidence: average overall score across mock interview reports.
    const feedbackRows = await db.select().from(interviewFeedback);
    const interviewPerformance =
      feedbackRows.length > 0
        ? Math.round(feedbackRows.reduce((s, f) => s + f.overallScore, 0) / feedbackRows.length)
        : null;

    const flashcardRows = await db.select().from(flashcard);

    // Activity score: applications, interviews, researches, follow-ups.
    const activity = activityScore({
      applications: activeApplications.filter((a) => a.status !== "Interested").length,
      interviews: interviewsTotal,
      researches: 0,
      followUpsDone: activeApplications.filter((a) => a.followUpAt && a.followUpAt >= now).length,
    });

    const readiness = computeReadiness({
      resumeQuality: latestAnalysis ? latestAnalysis.overallScore : null,
      technicalSkills,
      interviewPerformance,
      communication: profile?.englishConfidence
        ? Math.round((profile.englishConfidence / 5) * 100)
        : null,
      jobSearchActivity: activeApplications.length > 0 ? activity : null,
    });

    // Profile completeness (weighted fields that drive recommendations).
    const profileFields: Array<[string, unknown]> = [
      ["Education", profile?.educationLevel],
      ["Course/degree", profile?.courseDegree],
      ["Graduation date", profile?.graduationDate],
      ["Employment status", profile?.employmentStatus],
      ["Technical skills", parseJsonArray<string>(profile?.technicalSkills ?? null, []).length > 0],
      ["Preferred roles", parseJsonArray<string>(profile?.preferredRoles ?? null, []).length > 0],
      ["Expected salary", profile?.expectedSalaryMin ?? profile?.expectedSalaryMax],
      ["English confidence", profile?.englishConfidence],
      ["Study hours/day", profile?.studyHoursPerDay],
      ["Portfolio/GitHub", profile?.portfolioUrl ?? profile?.githubUrl],
    ];
    const missingProfileFields = profileFields.filter(([, v]) => !v).map(([k]) => k);
    const profileCompletePct = Math.round(
      ((profileFields.length - missingProfileFields.length) / profileFields.length) * 100
    );

    const dailyCtx: DailyContext = {
      hasResume: resumes.length > 0,
      hasResumeAnalysis: Boolean(latestAnalysis),
      resumeScore: latestAnalysis?.overallScore ?? null,
      profileCompletePct,
      missingProfileFields,
      overdueFollowUps: overdueFollowUps.length,
      interviewsWithin7Days: upcomingInterviews.length,
      applicationsThisWeek,
      activeApplications: activeApplications.length,
      studyHoursPerDay: profile?.studyHoursPerDay ?? null,
      hasAnswerBankEntries: flashcardRows.length > 0,
      technicalAssessmentDone: attempts.length > 0,
    };

    return NextResponse.json({
      readiness,
      profileCompletePct,
      missingProfileFields,
      resume: {
        count: resumes.length,
        primaryId: resumes.find((r) => r.isPrimary)?.id ?? resumes[0]?.id ?? null,
        latestScore: latestAnalysis?.overallScore ?? null,
        latestAnalyzedAt: latestAnalysis?.createdAt ?? null,
        criticalIssues: latestAnalysis
          ? (JSON.parse(latestAnalysis.issues) as Array<{ severity: string }>).filter(
              (i) => i.severity === "critical"
            ).length
          : 0,
      },
      applications: {
        total: activeApplications.length,
        appliedThisWeek: applicationsThisWeek,
        interviewsScheduled: upcomingInterviews.length,
        offers: activeApplications.filter((a) => a.status === "Offer Received").length,
        overdueFollowUps: overdueFollowUps.length,
        funnel: buildFunnel(appLikes),
        insights: analyzeDropOff(appLikes),
      },
      upcomingInterviews: upcomingInterviews.slice(0, 5).map((a) => ({
        id: a.id,
        companyName: a.companyName,
        jobTitle: a.jobTitle,
        interviewAt: a.interviewAt,
        status: a.status,
      })),
      overdueFollowUps: overdueFollowUps.slice(0, 5).map((a) => ({
        id: a.id,
        companyName: a.companyName,
        jobTitle: a.jobTitle,
        followUpAt: a.followUpAt,
        status: a.status,
      })),
      dailyTasks: buildDailyTasks(dailyCtx),
      disclaimer: readiness.disclaimer,
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

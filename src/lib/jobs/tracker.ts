/**
 * Job application tracker domain logic (PROJECT_SPEC §20):
 * pipeline funnel analytics, CSV export, duplicate detection, status helpers.
 * Pure functions — unit tested.
 */
import { ACTIVE_STATUSES, JOB_STATUSES, type JobStatus } from "@/types/job";

export interface ApplicationLike {
  id: number;
  companyName: string;
  jobTitle: string;
  status: JobStatus | string;
  appliedAt: number | null;
  createdAt: number;
  archivedAt: number | null;
  followUpAt: number | null;
  interviewAt: number | null;
}

/** Ordered stages used for the conversion funnel (terminal states excluded). */
export const FUNNEL_STAGES: JobStatus[] = [
  "Interested",
  "Preparing Application",
  "Applied",
  "Recruiter Screening",
  "Assessment Scheduled",
  "Technical Interview",
  "Final Interview",
  "Offer Received",
];

export function statusRank(status: string): number {
  const idx = FUNNEL_STAGES.indexOf(status as JobStatus);
  return idx === -1 ? FUNNEL_STAGES.length + 1 : idx;
}

export interface FunnelStage {
  status: JobStatus;
  count: number;
  /** % of applications that reached this stage at any point (approximation
   *  from current status — documented as an estimate, not a conclusion). */
  reachedPct: number;
}

/**
 * Builds the recruitment funnel from current application statuses.
 * Approximation note: an application's current status is treated as the furthest
 * stage it reached (true for normal forward progress).
 */
export function buildFunnel(applications: ApplicationLike[]): FunnelStage[] {
  const active = applications.filter((a) => !a.archivedAt);
  const furthest = active.map((a) => statusRank(a.status));
  const total = active.length || 1;
  return FUNNEL_STAGES.map((status) => {
    const reached = furthest.filter((rank) => rank <= statusRank(status) && rank <= FUNNEL_STAGES.indexOf("Offer Received")).length;
    return {
      status,
      // Both figures use active applications so counts and percentages agree.
      count: active.filter((a) => a.status === status).length,
      reachedPct: Math.round((reached / total) * 100),
    };
  });
}

export interface DropOffInsight {
  message: string;
  suggestion: string;
  /** Possible explanation only — explicitly not a definitive conclusion. */
  caveat: string;
}

export function analyzeDropOff(applications: ApplicationLike[]): DropOffInsight[] {
  const insights: DropOffInsight[] = [];
  const active = applications.filter((a) => !a.archivedAt);
  const appliedOrLater = active.filter((a) => statusRank(a.status) >= statusRank("Applied")).length;
  const interviews = active.filter((a) =>
    ["Technical Interview", "Final Interview", "Offer Received"].includes(a.status)
  ).length;
  const offers = active.filter((a) => a.status === "Offer Received").length;

  if (appliedOrLater >= 5 && interviews === 0) {
    insights.push({
      message: `${appliedOrLater} applications submitted but no interviews recorded yet.`,
      suggestion:
        "Review resume targeting (tailor each resume to the job description) and check that you meet the listed required skills before applying.",
      caveat:
        "This is a possible explanation, not a definitive conclusion — market conditions and role competitiveness also matter.",
    });
  }
  if (interviews >= 3 && offers === 0) {
    insights.push({
      message: `${interviews} interviews happened without an offer so far.`,
      suggestion:
        "Review interview performance: practice structured (STAR) answers, prepare company-specific questions, and rehearse your employment-gap explanation.",
      caveat:
        "This is a possible explanation, not a definitive conclusion — competition and role fit also influence outcomes.",
    });
  }
  const stale = active.filter(
    (a) => a.followUpAt && a.followUpAt < Date.now() && !["Rejected", "Withdrawn", "Offer Received"].includes(a.status)
  );
  if (stale.length > 0) {
    insights.push({
      message: `${stale.length} application(s) have an overdue follow-up.`,
      suggestion: "Send a polite follow-up email or update the application status.",
      caveat: "Follow-ups show professionalism but cannot control employer timelines.",
    });
  }
  return insights;
}

export function findDuplicates(
  applications: ApplicationLike[],
  candidate: { companyName: string; jobTitle: string }
): ApplicationLike[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const cCompany = norm(candidate.companyName);
  const cTitle = norm(candidate.jobTitle);
  return applications.filter(
    (a) => norm(a.companyName) === cCompany && norm(a.jobTitle) === cTitle
  );
}

const CSV_COLUMNS = [
  "Company",
  "Job Title",
  "Status",
  "Applied At",
  "Interview At",
  "Follow Up At",
  "Work Arrangement",
  "Salary Range",
  "Contact Name",
  "Contact Email",
  "Resume Version",
  "Posting URL",
  "Notes",
  "Feedback",
  "Rejection Reason",
] as const;

function csvEscape(value: string | null | undefined): string {
  const v = value ?? "";
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function applicationsToCsv(rows: Array<Record<string, string | number | null>>): string {
  const lines = [CSV_COLUMNS.join(",")];
  for (const r of rows) {
    lines.push(
      [
        csvEscape(r.companyName as string),
        csvEscape(r.jobTitle as string),
        csvEscape(r.status as string),
        csvEscape(r.appliedAt ? new Date(Number(r.appliedAt)).toISOString().slice(0, 10) : ""),
        csvEscape(r.interviewAt ? new Date(Number(r.interviewAt)).toISOString() : ""),
        csvEscape(r.followUpAt ? new Date(Number(r.followUpAt)).toISOString().slice(0, 10) : ""),
        csvEscape(r.workArrangement as string),
        csvEscape(r.salaryRange as string),
        csvEscape(r.contactName as string),
        csvEscape(r.contactEmail as string),
        csvEscape(r.resumeVersionLabel as string),
        csvEscape(r.postingUrl as string),
        csvEscape(r.notes as string),
        csvEscape(r.feedback as string),
        csvEscape(r.rejectionReason as string),
      ].join(",")
    );
  }
  // BOM so Excel on Windows opens UTF-8 correctly.
  return "\uFEFF" + lines.join("\r\n");
}

export { JOB_STATUSES, ACTIVE_STATUSES };

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, Skeleton } from "@/components/ui/misc";
import { formatDate, relativeDays, cn } from "@/lib/utils";

interface DailyTask {
  id: string;
  title: string;
  reason: string;
  minutes: number;
  href: string;
  priority: "high" | "medium" | "low";
}

interface DashboardData {
  readiness: {
    overall: number;
    components: Array<{
      key: string;
      label: string;
      weight: number;
      score: number;
      evidence: string;
      needsEvidence: boolean;
      improvement: string;
    }>;
    disclaimer: string;
    topPriorities: string[];
  };
  profileCompletePct: number;
  missingProfileFields: string[];
  resume: {
    count: number;
    primaryId: number | null;
    latestScore: number | null;
    latestAnalyzedAt: number | null;
    criticalIssues: number;
  };
  applications: {
    total: number;
    appliedThisWeek: number;
    interviewsScheduled: number;
    offers: number;
    overdueFollowUps: number;
    funnel: Array<{ status: string; count: number; reachedPct: number }>;
    insights: Array<{ message: string; suggestion: string; caveat: string }>;
  };
  upcomingInterviews: Array<{
    id: number;
    companyName: string;
    jobTitle: string;
    interviewAt: number | null;
    status: string;
  }>;
  overdueFollowUps: Array<{
    id: number;
    companyName: string;
    jobTitle: string;
    followUpAt: number | null;
    status: string;
  }>;
  dailyTasks: DailyTask[];
  disclaimer: string;
}

const priorityStyles: Record<DailyTask["priority"], string> = {
  high: "border-l-destructive",
  medium: "border-l-warning",
  low: "border-l-primary",
};

function scoreColor(score: number): string {
  if (score >= 75) return "text-success";
  if (score >= 50) return "text-warning";
  return "text-destructive";
}

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Failed to load dashboard");
        setData(body as DashboardData);
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  if (error) {
    return (
      <Alert variant="destructive">
        <p className="font-medium">Could not load your dashboard.</p>
        <p className="mt-1">{error}</p>
        <Button className="mt-3" variant="outline" onClick={() => window.location.reload()}>
          Try again
        </Button>
      </Alert>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading dashboard">
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* What should I do today */}
      <Card className="border-l-4 border-l-primary">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden />
                What should I do today?
              </CardTitle>
              <CardDescription>
                A short, realistic plan based on your current weak points and your available study time.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="hidden sm:inline-flex">
              {data.dailyTasks.reduce((s, t) => s + t.minutes, 0)} min total
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {data.dailyTasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing urgent — you are up to date. Try a practice interview or explore job matches.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.dailyTasks.map((task) => (
                <li key={task.id}>
                  <Link
                    href={task.href}
                    className={cn(
                      "flex items-center gap-3 rounded-md border border-l-4 bg-background px-4 py-3 transition-colors hover:bg-accent",
                      priorityStyles[task.priority]
                    )}
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{task.title}</p>
                      <p className="text-xs text-muted-foreground">{task.reason}</p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      <Clock className="mr-1 h-3 w-3" aria-hidden />
                      {task.minutes} min
                    </Badge>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Readiness + key stats */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" aria-hidden />
              Career readiness
            </CardTitle>
            <CardDescription>{data.readiness.disclaimer}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-4">
              <p className={cn("text-4xl font-bold tabular-nums", scoreColor(data.readiness.overall))}>
                {data.readiness.overall}
              </p>
              <div className="flex-1 pb-1">
                <Progress value={data.readiness.overall} />
                <p className="mt-1 text-xs text-muted-foreground">
                  Weighted estimate across 5 evidence-based components
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-3">
              {data.readiness.components.map((c) => (
                <div key={c.key}>
                  <div className="flex items-baseline justify-between text-sm">
                    <dt className="font-medium">{c.label}</dt>
                    <dd className={cn("tabular-nums", c.needsEvidence ? "text-muted-foreground" : scoreColor(c.score))}>
                      {c.needsEvidence ? "needs evidence" : `${c.score}/100`}
                    </dd>
                  </div>
                  <Progress value={c.score} className="mt-1 h-1.5" />
                  <p className="mt-1 text-xs text-muted-foreground">{c.evidence}</p>
                </div>
              ))}
            </dl>

            {data.readiness.topPriorities.length > 0 && (
              <div className="mt-4">
                <p className="section-title mb-2">Focus areas</p>
                <ul className="space-y-1.5">
                  {data.readiness.topPriorities.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-sm">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Resume quality</CardTitle>
            </CardHeader>
            <CardContent>
              {data.resume.count === 0 ? (
                <div>
                  <p className="text-sm text-muted-foreground">No resume yet.</p>
                  <Button asChild size="sm" className="mt-2">
                    <Link href="/resume-studio">
                      <FileText className="h-4 w-4" aria-hidden /> Create resume
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className={cn("text-2xl font-bold tabular-nums", scoreColor(data.resume.latestScore ?? 0))}>
                      {data.resume.latestScore != null ? `${data.resume.latestScore}/100` : "not analyzed"}
                    </span>
                    {data.resume.criticalIssues > 0 && (
                      <Badge variant="critical">{data.resume.criticalIssues} critical</Badge>
                    )}
                  </div>
                  {data.resume.latestAnalyzedAt && (
                    <p className="text-xs text-muted-foreground">
                      Analyzed {formatDate(data.resume.latestAnalyzedAt)}
                    </p>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <Link href="/resume-analysis">Open resume analysis</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Applications</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Active</dt>
                  <dd className="text-xl font-semibold tabular-nums">{data.applications.total}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">This week</dt>
                  <dd className="text-xl font-semibold tabular-nums">{data.applications.appliedThisWeek}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Interviews</dt>
                  <dd className="text-xl font-semibold tabular-nums">{data.applications.interviewsScheduled}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Offers</dt>
                  <dd className="text-xl font-semibold tabular-nums">{data.applications.offers}</dd>
                </div>
              </dl>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link href="/job-tracker">Open job tracker</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Interviews & follow-ups */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden />
              Upcoming interviews (7 days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.upcomingInterviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No interviews in the next 7 days. Keep applying — interview invitations appear here.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.upcomingInterviews.map((i) => (
                  <li key={i.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                    <div>
                      <p className="text-sm font-medium">{i.companyName}</p>
                      <p className="text-xs text-muted-foreground">{i.jobTitle}</p>
                    </div>
                    <Badge variant="info">{relativeDays(i.interviewAt)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-warning" aria-hidden />
              Pending follow-ups
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.overdueFollowUps.length === 0 ? (
              <p className="text-sm text-muted-foreground">No overdue follow-ups. Nicely done.</p>
            ) : (
              <ul className="space-y-2">
                {data.overdueFollowUps.map((f) => (
                  <li key={f.id} className="flex items-center justify-between rounded-md border px-3 py-2">
                    <div>
                      <p className="text-sm font-medium">{f.companyName}</p>
                      <p className="text-xs text-muted-foreground">{f.jobTitle}</p>
                    </div>
                    <Badge variant="warning">{relativeDays(f.followUpAt)}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Funnel & insights */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden />
              Application pipeline
            </CardTitle>
            <CardDescription>
              Approximation from current statuses — treat patterns as clues, not conclusions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {data.applications.funnel
                .filter((stage) => stage.count > 0 || stage.reachedPct > 0)
                .map((stage) => (
                  <li key={stage.status} className="grid grid-cols-[10rem_1fr_2.5rem] items-center gap-2 text-sm">
                    <span className="truncate text-muted-foreground">{stage.status}</span>
                    <Progress value={stage.reachedPct} className="h-2" />
                    <span className="text-right tabular-nums text-muted-foreground">{stage.count}</span>
                  </li>
                ))}
              {data.applications.funnel.every((s) => s.count === 0 && s.reachedPct === 0) && (
                <li className="text-sm text-muted-foreground">
                  Track your first application to start seeing pipeline data.
                </li>
              )}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
              What the numbers suggest
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.applications.insights.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Not enough application data yet for pattern insights (need a few recorded outcomes).
              </p>
            ) : (
              <ul className="space-y-3">
                {data.applications.insights.map((ins, idx) => (
                  <li key={idx} className="rounded-md border bg-background p-3">
                    <p className="text-sm font-medium">{ins.message}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{ins.suggestion}</p>
                    <p className="mt-1 text-xs italic text-muted-foreground">{ins.caveat}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

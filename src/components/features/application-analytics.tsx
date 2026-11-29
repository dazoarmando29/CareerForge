"use client";

/**
 * Application Analytics (PROJECT_SPEC §20 tail).
 * Pipeline funnel with conversion ratios, drop-off insights, application
 * timeline, status distribution, honest timing averages, and an outcome
 * journal where lessons learned are appended to the application's notes.
 * Every number is computed from real tracker records — where the data cannot
 * support a metric it says so instead of inventing one.
 */
import * as React from "react";
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Info,
  Target,
  TrendingUp,
} from "lucide-react";

import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Alert, Skeleton } from "@/components/ui/misc";
import { analyzeDropOff, buildFunnel, FUNNEL_STAGES, type ApplicationLike } from "@/lib/jobs/tracker";
import { cn, formatDate } from "@/lib/utils";
import { JOB_STATUSES } from "@/types/job";

// ---------------------------------------------------------------------------
// Types & helpers
// ---------------------------------------------------------------------------

/** The tracker fields analytics needs (superset of ApplicationLike). */
interface ApplicationRecord extends ApplicationLike {
  updatedAt: number;
  notes: string | null;
  feedback: string | null;
  rejectionReason: string | null;
}

interface ApiListResponse {
  applications: ApplicationRecord[];
}

const JSON_HEADERS = { "Content-Type": "application/json" };

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON body — handled by the status check below.
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

const STATUS_BADGE: Record<string, BadgeProps["variant"]> = {
  Interested: "secondary",
  "Preparing Application": "info",
  Applied: "default",
  "Recruiter Screening": "info",
  "Assessment Scheduled": "recommended",
  "Technical Interview": "recommended",
  "Final Interview": "warning",
  "Waiting for Response": "optional",
  "Offer Received": "success",
  Rejected: "critical",
  Withdrawn: "optional",
};

const OUTCOME_STATUSES = ["Offer Received", "Rejected", "Withdrawn"];

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={STATUS_BADGE[status] ?? "outline"}>{status}</Badge>;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Sunday-start week bucket for a timestamp. */
function weekStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay());
  return d.getTime();
}

function weekLabel(ts: number): string {
  return new Date(ts).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

/** Split "Lessons: …" (appended by this page) out of a notes field. */
function splitLessons(notes: string | null): { base: string; lessons: string } {
  if (!notes) return { base: "", lessons: "" };
  const idx = notes.indexOf("Lessons:");
  if (idx === -1) return { base: notes.trim(), lessons: "" };
  return { base: notes.slice(0, idx).trim(), lessons: notes.slice(idx + "Lessons:".length).trim() };
}

function joinLessons(base: string, lessons: string): string | null {
  const parts: string[] = [];
  if (base.trim()) parts.push(base.trim());
  if (lessons.trim()) parts.push(`Lessons: ${lessons.trim()}`);
  return parts.length > 0 ? parts.join("\n\n") : null;
}

// ---------------------------------------------------------------------------
// Funnel
// ---------------------------------------------------------------------------

function FunnelPanel({ apps }: { apps: ApplicationRecord[] }) {
  const funnel = React.useMemo(() => buildFunnel(apps), [apps]);
  const activeTotal = apps.filter((a) => !a.archivedAt).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" />
          Application funnel
        </CardTitle>
        <CardDescription>
          Share of tracked applications that reached each stage, with the conversion ratio between consecutive stages.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2.5">
          {funnel.map((stage) => (
            <div key={stage.status} className="flex items-center gap-3">
              <p className="w-44 shrink-0 text-xs font-medium text-muted-foreground">{stage.status}</p>
              <div className="h-5 flex-1 overflow-hidden rounded-md bg-secondary">
                <div
                  className="flex h-full items-center rounded-md bg-primary/80 px-2"
                  style={{ width: `${Math.max(stage.reachedPct, stage.count > 0 ? 4 : 0)}%` }}
                >
                  {stage.reachedPct >= 12 && (
                    <span className="text-[10px] font-semibold text-primary-foreground tabular-nums">
                      {stage.reachedPct}%
                    </span>
                  )}
                </div>
              </div>
              <p className="w-40 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {stage.reachedPct}% reached · {stage.count} here now
              </p>
            </div>
          ))}
        </div>

        {/* Conversion ratios between consecutive stages */}
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Stage-to-stage conversion
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FUNNEL_STAGES.slice(0, -1).map((status, i) => {
              const from = funnel[i];
              const to = funnel[i + 1];
              const pct = from.reachedPct > 0 ? Math.round((to.reachedPct / from.reachedPct) * 100) : null;
              return (
                <Badge key={status} variant={pct === null ? "optional" : pct >= 50 ? "success" : pct >= 20 ? "info" : "optional"}>
                  {status} → {to.status}: {pct === null ? "—" : `${pct}%`}
                </Badge>
              );
            })}
          </div>
        </div>

        <Alert className="mt-4">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">
              How this is computed: each application&rsquo;s <strong>current</strong> status is treated as the furthest
              stage it reached (true for normal forward progress). Rejected and withdrawn applications are not counted
              in &ldquo;reached&rdquo; for any stage, so the percentages are shares of all {activeTotal} non-archived
              tracked applications. This is an approximation, not a complete history of every stage each application
              passed through.
            </p>
          </div>
        </Alert>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Drop-off insights
// ---------------------------------------------------------------------------

function DropOffPanel({ apps }: { apps: ApplicationRecord[] }) {
  const insights = React.useMemo(() => analyzeDropOff(apps), [apps]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-primary" aria-hidden="true" />
          Drop-off insights
        </CardTitle>
        <CardDescription>Patterns in your pipeline — with the caveat that these are possibilities, not conclusions.</CardDescription>
      </CardHeader>
      <CardContent>
        {insights.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            No drop-off patterns detected yet — keep tracking applications and insights appear when there is enough
            data to say anything meaningful.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {insights.map((insight) => (
              <div key={insight.message} className="rounded-lg border bg-card p-4">
                <p className="text-sm font-medium">{insight.message}</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  <strong className="text-foreground">Suggestion:</strong> {insight.suggestion}
                </p>
                <div className="mt-2 rounded-md bg-muted/60 p-2">
                  <p className="text-xs text-muted-foreground">
                    <strong>Possible explanation, not a conclusion:</strong> {insight.caveat}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Timeline + status distribution + averages
// ---------------------------------------------------------------------------

function TimelinePanel({ apps }: { apps: ApplicationRecord[] }) {
  /** Weekly buckets over the last 12 weeks (by application date, falling back to creation). */
  const weeks = React.useMemo(() => {
    const counts = new Map<number, number>();
    for (const app of apps) {
      const ts = app.appliedAt ?? app.createdAt;
      if (!ts) continue;
      const key = weekStart(ts);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (counts.size === 0) return [];
    // Walk back 11 weeks from the current one; step via setDate so DST shifts
    // in the user's timezone cannot skew the buckets.
    const out: Array<{ week: number; count: number }> = [];
    const cursor = new Date(weekStart(Date.now() - 11 * 7 * 86_400_000));
    for (let i = 0; i <= 11; i++) {
      const w = weekStart(cursor.getTime());
      out.push({ week: w, count: counts.get(w) ?? 0 });
      cursor.setDate(cursor.getDate() + 7);
    }
    return out;
  }, [apps]);

  const maxWeek = Math.max(1, ...weeks.map((w) => w.count));

  const statusCounts = React.useMemo(() => {
    return JOB_STATUSES.map((status) => ({
      status,
      count: apps.filter((a) => a.status === status).length,
    })).filter((s) => s.count > 0);
  }, [apps]);
  const maxStatus = Math.max(1, ...statusCounts.map((s) => s.count));

  // Timing averages — only computed where the timestamps genuinely support it.
  const toInterview = apps.filter((a) => a.appliedAt && a.interviewAt && a.interviewAt >= a.appliedAt);
  const toApply = apps.filter((a) => a.appliedAt && a.appliedAt >= a.createdAt);
  const avgDaysToInterview =
    toInterview.length > 0
      ? round1(toInterview.reduce((sum, a) => sum + (a.interviewAt! - a.appliedAt!) / 86_400_000, 0) / toInterview.length)
      : null;
  const avgDaysToApply =
    toApply.length > 0
      ? round1(toApply.reduce((sum, a) => sum + (a.appliedAt! - a.createdAt) / 86_400_000, 0) / toApply.length)
      : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            Applications over time
          </CardTitle>
          <CardDescription>Applications per week (application date, or creation date when no application date was recorded) — last 12 weeks.</CardDescription>
        </CardHeader>
        <CardContent>
          {weeks.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
              Not enough data to draw a timeline yet.
            </p>
          ) : (
            <div className="flex h-40 items-end gap-1.5">
              {weeks.map((w) => (
                <div key={w.week} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-medium text-muted-foreground tabular-nums">{w.count}</span>
                  <div
                    className={cn("w-full rounded-t-sm", w.count > 0 ? "bg-primary/80" : "bg-secondary")}
                    style={{ height: `${Math.max((w.count / maxWeek) * 100, w.count > 0 ? 6 : 2)}%` }}
                  />
                  <span className="text-[9px] text-muted-foreground">{weekLabel(w.week)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              Status distribution
            </CardTitle>
            <CardDescription>Every tracked application by its current status.</CardDescription>
          </CardHeader>
          <CardContent>
            {statusCounts.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                No applications to summarize yet.
              </p>
            ) : (
              <div className="space-y-2">
                {statusCounts.map((s) => (
                  <div key={s.status} className="flex items-center gap-3">
                    <p className="w-40 shrink-0 truncate text-xs font-medium text-muted-foreground">{s.status}</p>
                    <div className="h-4 flex-1 overflow-hidden rounded-md bg-secondary">
                      <div
                        className="h-full rounded-md bg-primary/80"
                        style={{ width: `${(s.count / maxStatus) * 100}%` }}
                      />
                    </div>
                    <p className="w-8 shrink-0 text-right text-xs tabular-nums">{s.count}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              Timing averages
            </CardTitle>
            <CardDescription>Computed only from applications where both timestamps exist.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="rounded-md border p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Application → interview
                </p>
                {avgDaysToInterview !== null ? (
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {avgDaysToInterview} days{" "}
                    <span className="text-xs font-normal text-muted-foreground">(n = {toInterview.length})</span>
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Not enough data — needs applications with both an application date and an interview date.
                  </p>
                )}
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Tracking → applying
                </p>
                {avgDaysToApply !== null ? (
                  <p className="mt-1 text-lg font-semibold tabular-nums">
                    {avgDaysToApply} days{" "}
                    <span className="text-xs font-normal text-muted-foreground">(n = {toApply.length})</span>
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">
                    Not enough data — needs applications with an application date at or after the tracking date.
                  </p>
                )}
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Average days in current stage
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Not enough data — status changes are not recorded historically, so time-in-stage cannot be computed
                  honestly. The tracker only stores the current status.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Outcome journal
// ---------------------------------------------------------------------------

function JournalRow({ app, onUpdated }: { app: ApplicationRecord; onUpdated: (updated: ApplicationRecord) => void }) {
  const split = React.useMemo(() => splitLessons(app.notes), [app.notes]);
  const [lessons, setLessons] = React.useState(split.lessons);
  const [saving, setSaving] = React.useState(false);
  const [note, setNote] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setLessons(split.lessons);
    setNote(null);
    setError(null);
  }, [split.lessons]);

  async function save() {
    setSaving(true);
    setNote(null);
    setError(null);
    try {
      const res = await fetch(`/api/applications/${app.id}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ notes: joinLessons(split.base, lessons) }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : `Request failed with status ${res.status}`;
        throw new Error(message);
      }
      const updated = (data as { application: ApplicationRecord }).application;
      onUpdated(updated);
      setNote("Lessons saved to this application's notes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the lessons.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">
            {app.jobTitle} <span className="text-muted-foreground">at</span> {app.companyName}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Applied {formatDate(app.appliedAt ?? app.createdAt)} · last updated {formatDate(app.updatedAt)}
          </p>
        </div>
        <StatusBadge status={app.status} />
      </div>

      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        {app.status === "Rejected" && (
          <p>
            <strong className="text-foreground">Rejection reason:</strong>{" "}
            {app.rejectionReason?.trim() ? app.rejectionReason : "not recorded — if the employer gave one, add it in the tracker."}
          </p>
        )}
        {app.feedback?.trim() && (
          <p>
            <strong className="text-foreground">Feedback:</strong> {app.feedback}
          </p>
        )}
        {!app.feedback?.trim() && app.status !== "Rejected" && (
          <p>No feedback recorded for this outcome.</p>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        <label htmlFor={`lessons-${app.id}`} className="text-xs font-medium text-muted-foreground">
          Lessons learned — what would you do differently next time?
        </label>
        <Textarea
          id={`lessons-${app.id}`}
          value={lessons}
          onChange={(e) => setLessons(e.target.value)}
          placeholder="e.g. Tailor the resume to the posting earlier; prepare a concrete example for the system-design question…"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={() => void save()} disabled={saving}>
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? "Saving…" : "Save lessons"}
          </Button>
          {note && (
            <span className="inline-flex items-center gap-1 text-xs text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {note}
            </span>
          )}
          {error && (
            <span className="inline-flex items-center gap-1 text-xs text-destructive">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {error}
            </span>
          )}
          <span className="text-[11px] text-muted-foreground">
            Saved into this application&rsquo;s notes as &ldquo;Lessons: …&rdquo; — nothing is sent anywhere.
          </span>
        </div>
      </div>
    </div>
  );
}

function OutcomeJournal({
  apps,
  onUpdated,
}: {
  apps: ApplicationRecord[];
  onUpdated: (updated: ApplicationRecord) => void;
}) {
  const outcomes = apps
    .filter((a) => OUTCOME_STATUSES.includes(a.status))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Edit3 className="h-4 w-4 text-primary" aria-hidden="true" />
          Outcome journal
        </CardTitle>
        <CardDescription>
          Every offer, rejection and withdrawal — record what you learned while it is fresh. Lessons are appended to the
          application&apos;s notes (marked &ldquo;Lessons: …&rdquo;).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {outcomes.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            No outcomes yet — when an application reaches an offer, rejection or withdrawal, it shows up here so you can
            capture the lesson.
          </p>
        ) : (
          <div className="space-y-3">
            {outcomes.map((app) => (
              <JournalRow key={app.id} app={app} onUpdated={onUpdated} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function ApplicationAnalyticsView() {
  const [apps, setApps] = React.useState<ApplicationRecord[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [active, archived] = await Promise.all([
        fetchJson<ApiListResponse>("/api/applications"),
        fetchJson<ApiListResponse>("/api/applications?archived=1"),
      ]);
      setApps([...active.applications, ...archived.applications]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  function replaceApplication(updated: ApplicationRecord) {
    setApps((prev) => (prev ? prev.map((a) => (a.id === updated.id ? updated : a)) : prev));
  }

  const list = apps ?? [];
  const activeCount = list.filter((a) => !a.archivedAt).length;
  const outcomeCount = list.filter((a) => OUTCOME_STATUSES.includes(a.status)).length;
  const offerCount = list.filter((a) => a.status === "Offer Received").length;
  const interviewCount = list.filter((a) => a.interviewAt).length;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Application Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Conversion funnel, drop-off insights, timelines and outcome lessons — computed from your real tracker records.
          Where the data cannot support a number, this page says so instead of guessing.
        </p>
      </div>

      {loading && apps === null ? (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : error ? (
        <Card className="mt-6 p-8 text-center">
          <AlertTriangle className="mx-auto h-6 w-6 text-destructive" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">Could not load your applications</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <Button className="mt-4" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </Card>
      ) : list.length === 0 ? (
        <Card className="mt-6 p-10 text-center">
          <Briefcase className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">Track a few applications first</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Analytics need real data — add applications in the Job Application Tracker and this page computes funnel,
            conversion and outcome insights from them. Percentages from fewer than 5 records swing wildly, so expect the
            picture to sharpen as your tracker fills up.
          </p>
          <Button className="mt-4" asChild>
            <a href="/job-tracker">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Open the Job Application Tracker
            </a>
          </Button>
        </Card>
      ) : (
        <div className="mt-6 space-y-4">
          {/* Summary strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tracked total</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{list.length}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{activeCount} active · {list.length - activeCount} archived</p>
                </div>
                <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">With interview dates</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{interviewCount}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">interview date recorded</p>
                </div>
                <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Offers</p>
                  <p className={cn("mt-1 text-2xl font-semibold tabular-nums", offerCount > 0 && "text-success")}>{offerCount}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">status: Offer Received</p>
                </div>
                <Target className={cn("h-4 w-4", offerCount > 0 ? "text-success" : "text-primary")} aria-hidden="true" />
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Recorded outcomes</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{outcomeCount}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">offer / rejected / withdrawn</p>
                </div>
                <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
            </Card>
          </div>

          {activeCount < 5 && (
            <Alert variant="warning">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <p className="text-xs">
                  With fewer than 5 active applications, every percentage here moves a lot when a single application
                  changes. Read the funnel as a rough picture, not a verdict — track a few more applications first.
                </p>
              </div>
            </Alert>
          )}

          <FunnelPanel apps={list} />
          <DropOffPanel apps={list} />
          <TimelinePanel apps={list} />
          <OutcomeJournal apps={list} onUpdated={replaceApplication} />
        </div>
      )}
    </div>
  );
}

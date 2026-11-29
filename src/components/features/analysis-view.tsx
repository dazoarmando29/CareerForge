"use client";

/**
 * Resume Analysis page (spec §5): deterministic offline analysis with optional
 * AI enrichment, category scores, severity-classified issues with before/after
 * examples, and keyword alignment against a pasted job description.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import type { ResumeDto } from "@/lib/resume/dto";
import { cn } from "@/lib/utils";

interface AnalysisIssue {
  id: string;
  category: string;
  severity: "critical" | "recommended" | "optional";
  message: string;
  location: string | null;
  recommendation: string;
  before: string | null;
  after: string | null;
  source: "deterministic" | "ai";
}

interface AnalysisReport {
  id?: number;
  overallScore: number;
  categories: Array<{ key: string; label: string; score: number; explanation: string; weight: number }>;
  issues: AnalysisIssue[];
  keywordAlignment: { matched: string[]; missing: string[]; coverage: number } | null;
  summary: string;
  engine: string;
  createdAt?: number;
}

const severityOrder: Record<AnalysisIssue["severity"], number> = {
  critical: 0,
  recommended: 1,
  optional: 2,
};

const severityBadge: Record<AnalysisIssue["severity"], "critical" | "recommended" | "optional"> = {
  critical: "critical",
  recommended: "recommended",
  optional: "optional",
};

function scoreColor(score: number): string {
  if (score >= 75) return "text-success";
  if (score >= 50) return "text-warning";
  return "text-destructive";
}

export function AnalysisView() {
  const [resumes, setResumes] = useState<ResumeDto[] | null>(null);
  const [resumeId, setResumeId] = useState<number | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/resumes").then((r) => r.json()),
      fetch("/api/ai/status").then((r) => r.json()).catch(() => ({ ai: { configured: false } })),
    ])
      .then(([resumesBody, aiBody]) => {
        const list = (resumesBody.resumes ?? []) as ResumeDto[];
        setResumes(list);
        setResumeId(list[0]?.id ?? null);
        setAiAvailable(Boolean(aiBody?.ai?.configured));
      })
      .catch((e) => setError(String(e)));
  }, []);

  const run = async () => {
    if (!resumeId) return;
    setRunning(true);
    setError(null);
    setAiWarning(null);
    try {
      const res = await fetch(`/api/resumes/${resumeId}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobDescription: jobDescription.trim().length > 40 ? jobDescription : null,
          useAi,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Analysis failed");
      setReport(body.analysis as AnalysisReport);
      setAiWarning(body.aiWarning ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  if (resumes === null) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const grouped: Record<AnalysisIssue["severity"], AnalysisIssue[]> = {
    critical: [],
    recommended: [],
    optional: [],
  };
  if (report) {
    for (const issue of [...report.issues].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity])) {
      grouped[issue.severity].push(issue);
    }
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <p className="font-medium">Analysis could not run.</p>
          <p className="mt-1">{error}</p>
        </Alert>
      )}
      {aiWarning && (
        <Alert variant="warning">
          <span className="inline-flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{aiWarning}</span>
          </span>
        </Alert>
      )}

      {/* Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Analyze your resume</CardTitle>
          <CardDescription>
            The offline analyzer always runs — no API key needed. It checks ATS compatibility, measurable
            achievements, wording, structure, and (optionally) keyword alignment with a job description.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={resumeId ? String(resumeId) : ""} onValueChange={(v) => setResumeId(Number(v))}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Choose a resume" />
              </SelectTrigger>
              <SelectContent>
                {resumes.map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>
                    {r.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={run} disabled={running || !resumeId}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Target className="h-4 w-4" aria-hidden />}
              Run analysis
            </Button>
            {resumes.length === 0 && (
              <Button asChild variant="outline">
                <Link href="/resume-studio">Create a resume first</Link>
              </Button>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="jd">Job description (optional — enables keyword alignment)</Label>
            <Textarea
              id="jd"
              rows={5}
              placeholder="Paste the job posting text here to see which keywords your resume covers and which are missing…"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Only add missing keywords that truthfully describe you. The analyzer never suggests inventing
              experience.
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={useAi}
              disabled={!aiAvailable}
              onChange={(e) => setUseAi(e.target.checked)}
              className="h-4 w-4"
            />
            <span>
              Also run AI enrichment (sends this resume text to your configured provider — consent and redaction
              rules apply)
              {!aiAvailable && (
                <span className="ml-1 text-xs text-muted-foreground">
                  — unavailable until an AI provider is configured (Settings)
                </span>
              )}
            </span>
          </label>
        </CardContent>
      </Card>

      {report && (
        <>
          {/* Overall */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <p className={cn("text-4xl font-bold tabular-nums", scoreColor(report.overallScore))}>
                    {report.overallScore}
                    <span className="text-base font-normal text-muted-foreground">/100</span>
                  </p>
                  <p className="text-xs text-muted-foreground">Overall quality estimate</p>
                </div>
                <div className="flex-1">
                  <p className="text-sm">{report.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="outline">
                      Engine: {report.engine === "deterministic" ? "deterministic (offline)" : report.engine}
                    </Badge>
                    <Badge variant="critical">{grouped.critical.length} critical</Badge>
                    <Badge variant="recommended">{grouped.recommended.length} recommended</Badge>
                    <Badge variant="optional">{grouped.optional.length} optional</Badge>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Scores are explainable estimates based on the documented checks below — not hiring guarantees.
              </p>
            </CardContent>
          </Card>

          {/* Categories */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Category scores</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {report.categories.map((c) => (
                <div key={c.key}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{c.label}</span>
                    <span className={cn("tabular-nums", scoreColor(c.score))}>{c.score}/100</span>
                  </div>
                  <Progress value={c.score} className="mt-1 h-1.5" />
                  <p className="mt-1 text-xs text-muted-foreground">{c.explanation}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Keyword alignment */}
          {report.keywordAlignment && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Target className="h-4 w-4 text-primary" aria-hidden />
                  Keyword alignment — {report.keywordAlignment.coverage}% coverage
                </CardTitle>
                <CardDescription>
                  Compared with the job description you pasted. Add missing keywords only where they are true.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="section-title mb-1.5">Covered by your resume</p>
                  <div className="flex flex-wrap gap-1.5">
                    {report.keywordAlignment.matched.map((k) => (
                      <Badge key={k} variant="success">
                        {k}
                      </Badge>
                    ))}
                    {report.keywordAlignment.matched.length === 0 && (
                      <p className="text-sm text-muted-foreground">None of the frequent keywords matched yet.</p>
                    )}
                  </div>
                </div>
                <div>
                  <p className="section-title mb-1.5">Missing (add only if true for you)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {report.keywordAlignment.missing.map((k) => (
                      <Badge key={k} variant="warning">
                        {k}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Issues by severity */}
          {(["critical", "recommended", "optional"] as const).map((severity) =>
            grouped[severity].length > 0 ? (
              <Card key={severity}>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {severity === "critical" ? (
                      <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden />
                    ) : severity === "recommended" ? (
                      <Info className="h-4 w-4 text-warning" aria-hidden />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-muted-foreground" aria-hidden />
                    )}
                    {severity === "critical"
                      ? "Critical issues — fix before applying"
                      : severity === "recommended"
                        ? "Recommended improvements"
                        : "Optional polish"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {grouped[severity].map((issue) => (
                    <div key={issue.id} className="rounded-md border bg-background p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={severityBadge[issue.severity]}>{issue.category}</Badge>
                        {issue.location && (
                          <span className="text-xs text-muted-foreground">{issue.location}</span>
                        )}
                        {issue.source === "ai" && <Badge variant="info">AI suggestion</Badge>}
                      </div>
                      <p className="mt-2 text-sm">{issue.message}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        <strong>What to do:</strong> {issue.recommendation}
                      </p>
                      {(issue.before || issue.after) && (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {issue.before && (
                            <div className="rounded border bg-destructive/5 p-2">
                              <p className="text-[10px] font-semibold uppercase text-destructive">Before</p>
                              <p className="mt-1 text-xs">{issue.before}</p>
                            </div>
                          )}
                          {issue.after && (
                            <div className="rounded border bg-success/5 p-2">
                              <p className="text-[10px] font-semibold uppercase text-success">After</p>
                              <p className="mt-1 text-xs">{issue.after}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : null
          )}

          <Alert>
            <span className="inline-flex items-start gap-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Ready to fix these? Open the{" "}
                <Link href="/resume-studio" className="font-medium underline">
                  Resume Studio
                </Link>{" "}
                — changes autosave, and you can snapshot versions before big edits.
              </span>
            </span>
          </Alert>
        </>
      )}
    </div>
  );
}

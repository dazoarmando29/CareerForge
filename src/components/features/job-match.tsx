"use client";

/**
 * Job Description Analyzer & Resume Matching (PROJECT_SPEC §9).
 * Deterministic, evidence-honest matching: every requirement shows what the
 * match is based on (assessment-verified, self-reported, partial, or missing).
 * This tool never claims the user qualifies when there is no evidence.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FileText,
  GraduationCap,
  Info,
  Loader2,
  MapPin,
  PencilLine,
  RefreshCw,
  ShieldAlert,
  Target,
  Upload,
  Wallet,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, Separator, Skeleton } from "@/components/ui/misc";
import {
  Checkbox,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import type { JobRequirement, ParsedJobRequirements, RequirementState } from "@/types/job";
import type { JobMatchReport } from "@/lib/jobs/jd-parse";
import type { ResumeDto } from "@/lib/resume/dto";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Honest state labels — the wording matters as much as the colors.
// ---------------------------------------------------------------------------

const STATE_META: Record<RequirementState, { variant: "success" | "info" | "warning" | "critical" | "secondary"; label: string }> = {
  demonstrated: { variant: "success", label: "Verified by assessment" },
  "self-reported": { variant: "info", label: "In your resume/profile" },
  partial: { variant: "warning", label: "Partial match" },
  missing: { variant: "critical", label: "Missing" },
  unknown: { variant: "secondary", label: "Unknown" },
};

const STATE_LEGEND: Array<{ state: RequirementState; explanation: string }> = [
  { state: "demonstrated", explanation: "backed by a CareerForge assessment result — independently verified." },
  { state: "self-reported", explanation: "listed in your resume/profile but NOT independently verified." },
  { state: "partial", explanation: "a related skill or keyword was found — not an exact match." },
  { state: "missing", explanation: "no supporting evidence found in your resume or profile." },
  { state: "unknown", explanation: "the analyzer could not classify this requirement." },
];

function categoryLabel(category: string): string {
  switch (category) {
    case "skill":
      return "Skill";
    case "experience":
      return "Experience";
    case "education":
      return "Education";
    case "certification":
      return "Certification";
    case "soft-skill":
      return "Soft skill";
    default:
      return category;
  }
}

function scoreColor(score: number): string {
  if (score >= 70) return "text-success";
  if (score >= 40) return "text-warning";
  return "text-destructive";
}

function scoreBarColor(score: number): string {
  if (score >= 70) return "bg-success";
  if (score >= 40) return "bg-warning";
  return "bg-destructive";
}

function salaryText(p: ParsedJobRequirements): string | null {
  if (p.salaryMin == null && p.salaryMax == null) return null;
  const currency = p.salaryCurrency ?? "PHP";
  const fmt = (n: number) => n.toLocaleString();
  if (p.salaryMin != null && p.salaryMax != null) return `${currency} ${fmt(p.salaryMin)} – ${fmt(p.salaryMax)}`;
  if (p.salaryMin != null) return `${currency} ${fmt(p.salaryMin)}+`;
  return `up to ${currency} ${fmt(p.salaryMax as number)}`;
}

function arrangementText(value: string | null): string | null {
  if (!value) return null;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isMatched(req: JobRequirement): boolean {
  return req.state === "demonstrated" || req.state === "self-reported";
}

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------

function SummaryField({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-md border bg-background p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {label}
      </p>
      <p className={cn("mt-1 text-sm", value ? "font-medium text-foreground" : "text-muted-foreground")}>
        {value ?? "Not specified in the posting"}
      </p>
    </div>
  );
}

function RequirementRow({ req }: { req: JobRequirement }) {
  const meta = STATE_META[req.state ?? "unknown"];
  return (
    <div className="rounded-md border bg-background p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-[12rem] flex-1 text-sm">{req.text}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{categoryLabel(req.category)}</Badge>
          <Badge variant={meta.variant}>{meta.label}</Badge>
        </div>
      </div>
      {req.matchedEvidence && (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
          {req.state === "partial" ? (
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          ) : (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          )}
          <span>{req.matchedEvidence}</span>
        </p>
      )}
    </div>
  );
}

function NoteList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function ResultSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Analyzing the job description">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

interface MatchResult {
  match: JobMatchReport;
  parsed: ParsedJobRequirements;
}

export function JobMatchView() {
  const [resumes, setResumes] = useState<ResumeDto[] | null>(null);
  const [resumeId, setResumeId] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [savePosting, setSavePosting] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<MatchResult | null>(null);
  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tailoring, setTailoring] = useState(false);
  const [tailorResult, setTailorResult] = useState<{ notes: string[]; title: string; resumeId: number } | null>(null);
  const [tailorError, setTailorError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/resumes")
      .then((r) => r.json())
      .then((body: { resumes?: ResumeDto[] }) => {
        const list = body.resumes ?? [];
        setResumes(list);
        const primary = list.find((r) => r.isPrimary) ?? list[0] ?? null;
        setResumeId(primary ? primary.id : null);
      })
      .catch((e) => setError(`Could not load your resumes: ${String(e)}`));
  }, []);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".txt") && file.type !== "text/plain") {
      setFileError("Only plain-text (.txt) job description files are supported here.");
      return;
    }
    try {
      const content = await file.text();
      if (content.length > 30_000) {
        setFileError("That file is over 30,000 characters — trim it to the essentials and paste the rest manually.");
        return;
      }
      setFileError(null);
      setText(content);
      setFileName(file.name);
    } catch {
      setFileError("Could not read that file — try opening it and pasting the text instead.");
    }
  };

  const analyze = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    setSaveNotice(null);
    try {
      const res = await fetch("/api/jobs/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, resumeId: resumeId ?? undefined }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Matching failed");
      setResult({ match: body.match as JobMatchReport, parsed: body.parsed as ParsedJobRequirements });

      if (savePosting) {
        try {
          const saveRes = await fetch("/api/jobs/parse", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, save: true }),
          });
          const saveBody = await saveRes.json();
          if (!saveRes.ok) throw new Error(saveBody.error ?? "Saving failed");
          setSaveNotice({
            ok: true,
            message: `Posting saved to your library (posting #${saveBody.jobPostingId}).`,
          });
        } catch (saveErr) {
          setSaveNotice({
            ok: false,
            message: `The match ran, but the posting could not be saved: ${saveErr instanceof Error ? saveErr.message : String(saveErr)}`,
          });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  const textTooShort = text.trim().length < 50;
  const parsed = result?.parsed ?? null;
  const match = result?.match ?? null;
  const requiredMatched = match ? match.required.filter(isMatched).length : 0;

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">Analysis could not run.</p>
              <p className="mt-1">{error}</p>
            </div>
            <Button variant="outline" size="sm" onClick={analyze} disabled={running || textTooShort}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Retry
            </Button>
          </div>
        </Alert>
      )}
      {saveNotice && (
        <Alert variant={saveNotice.ok ? "success" : "warning"}>{saveNotice.message}</Alert>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Input panel                                                      */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle>Match a job posting</CardTitle>
          <CardDescription>
            Paste the job description below. The analyzer extracts the requirements and compares them with
            your resume and profile — every match shows its evidence, and unproven claims stay unproven.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[16rem] flex-1 space-y-1">
              <Label htmlFor="jm-resume">Match against this resume</Label>
              {resumes && resumes.length > 0 && resumeId != null ? (
                <Select value={String(resumeId)} onValueChange={(v) => setResumeId(Number(v))}>
                  <SelectTrigger id="jm-resume" className="w-full sm:w-72">
                    <SelectValue placeholder="Choose a resume" />
                  </SelectTrigger>
                  <SelectContent>
                    {resumes.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        {r.title}
                        {r.isPrimary ? " (primary)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">
                    {resumes === null
                      ? "Loading your resumes…"
                      : "No resume on file — matching will use your profile only."}
                  </p>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/resume-studio">Create a resume</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="jm-text">Job description</Label>
            <Textarea
              id="jm-text"
              rows={10}
              placeholder={
                "Paste the full job posting here. Example:\n\nJob Title: Junior IT Support Specialist\nCompany: Acme Services Inc.\nLocation: Makati City\nWork setup: Hybrid\nSalary: PHP 25,000 - PHP 32,000\n\nRequirements:\n- Graduate of BS Information Technology or related course\n- 1+ year experience in help desk or technical support\n- Knowledge of Windows, networking and ticketing tools\n\nPreferred:\n- With CompTIA A+ certification"
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {textTooShort && text.trim().length > 0
                  ? "Paste at least 50 characters of the posting to analyze."
                  : "Tip: include the Requirements / Preferred sections for the most accurate extraction."}
              </span>
              <span className="tabular-nums">{text.length.toLocaleString()} / 30,000</span>
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="jm-file">…or load a .txt file</Label>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="jm-file"
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm shadow-sm hover:bg-accent hover:text-accent-foreground"
              >
                <Upload className="h-4 w-4" aria-hidden />
                Choose .txt file
              </label>
              <input
                id="jm-file"
                type="file"
                accept=".txt,text/plain"
                className="sr-only"
                onChange={onFile}
              />
              {fileName && (
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <FileText className="h-4 w-4" aria-hidden />
                  {fileName}
                </span>
              )}
            </div>
            {fileError ? (
              <p className="text-xs text-destructive">{fileError}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Plain-text (.txt) only. The file is read in your browser — nothing is uploaded anywhere else.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="jm-url">Posting URL</Label>
            <Input id="jm-url" placeholder="https://…" disabled />
            <p className="text-xs text-muted-foreground">
              URL import requires internet access and is available through Company Research; paste the
              description here instead.
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={savePosting}
              onCheckedChange={(v) => setSavePosting(v === true)}
              aria-label="Save this posting"
            />
            <span>Save this posting to your library</span>
          </label>

          <div>
            <Button onClick={analyze} disabled={running || textTooShort}>
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Target className="h-4 w-4" aria-hidden />
              )}
              Analyze
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Results                                                          */}
      {/* ---------------------------------------------------------------- */}
      {running ? (
        <ResultSkeleton />
      ) : !result ? (
        <Card>
          <CardContent className="pt-6">
            <div className="mx-auto max-w-xl text-center">
              <Target className="mx-auto h-8 w-8 text-primary" aria-hidden />
              <p className="mt-2 font-medium">Nothing analyzed yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Paste a job description above and press <strong>Analyze</strong> to see:
              </p>
              <ul className="mt-3 space-y-1.5 text-left text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  The extracted requirements (required vs preferred) with the posting&apos;s key facts.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  An evidence-honest compatibility estimate — self-reported skills are never treated as
                  verified.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  Missing keywords, possible disqualifiers, and what to study before applying.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Extracted summary */}
          {parsed && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Extracted from the posting
                  {parsed.jobTitle ? ` — ${parsed.jobTitle}` : ""}
                  {parsed.company ? ` · ${parsed.company}` : ""}
                </CardTitle>
                <CardDescription>
                  Only what the posting actually states. Anything the posting does not mention is labeled
                  as such — never guessed.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <SummaryField icon={Briefcase} label="Job title" value={parsed.jobTitle} />
                  <SummaryField icon={Briefcase} label="Company" value={parsed.company} />
                  <SummaryField
                    icon={MapPin}
                    label="Work arrangement"
                    value={arrangementText(parsed.workArrangement)}
                  />
                  <SummaryField icon={MapPin} label="Location" value={parsed.location} />
                  <SummaryField icon={Wallet} label="Salary" value={salaryText(parsed)} />
                  <SummaryField
                    icon={Target}
                    label="Experience"
                    value={parsed.experienceYears != null ? `${parsed.experienceYears}+ years mentioned` : null}
                  />
                  <SummaryField icon={GraduationCap} label="Education" value={parsed.education} />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Compatibility */}
          {match && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-wrap items-center gap-6">
                  <div>
                    <p className={cn("text-4xl font-bold tabular-nums", scoreColor(match.compatibility))}>
                      {match.compatibility}
                      <span className="text-base font-normal text-muted-foreground">/100</span>
                    </p>
                    <p className="text-xs text-muted-foreground">Compatibility estimate</p>
                  </div>
                  <div className="min-w-[16rem] flex-1 space-y-2">
                    <Progress
                      value={match.compatibility}
                      indicatorClassName={scoreBarColor(match.compatibility)}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="success">
                        {requiredMatched}/{match.requiredTotal} required covered
                      </Badge>
                      <Badge variant="critical">{match.missingRequired.length} required missing</Badge>
                      <Badge variant="secondary">{match.preferred.length} preferred listed</Badge>
                    </div>
                  </div>
                </div>
                <Alert>
                  <span className="inline-flex items-start gap-2">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>{match.disclaimer}</span>
                  </span>
                </Alert>
              </CardContent>
            </Card>
          )}

          {/* Legend */}
          {match && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Info className="h-4 w-4 text-primary" aria-hidden />
                  How to read the match states
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5">
                  {STATE_LEGEND.map(({ state, explanation }) => (
                    <li key={state} className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant={STATE_META[state].variant}>{STATE_META[state].label}</Badge>
                      <span className="text-muted-foreground">{explanation}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted-foreground">
                  This tool never upgrades a state to make you look like a better fit. &quot;Verified&quot;
                  requires a CareerForge assessment result; everything else is exactly what it says.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Required / preferred */}
          {match && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Required — {match.required.length}</CardTitle>
                  <CardDescription>Must-haves listed in the posting.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {match.required.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No required qualifications were detected in this posting.
                    </p>
                  ) : (
                    match.required.map((req, i) => <RequirementRow key={i} req={req} />)
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Preferred — {match.preferred.length}</CardTitle>
                  <CardDescription>Nice-to-haves — missing these is not a blocker.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {match.preferred.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No preferred qualifications were detected in this posting.
                    </p>
                  ) : (
                    match.preferred.map((req, i) => <RequirementRow key={i} req={req} />)
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Missing keywords */}
          {match && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-4 w-4 text-warning" aria-hidden />
                  Missing keywords — add only if true
                </CardTitle>
                <CardDescription>
                  These terms appear in the posting but have no support in your resume or profile. Add one
                  only if it truthfully describes you. Fabricating skills is never worth it — you will be
                  asked about them in interviews and assessments.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {match.missingKeywords.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nothing missing here — every detected keyword has at least some support in your
                    resume/profile.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {match.missingKeywords.map((k) => (
                      <Badge key={k} variant="warning">
                        {k}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Notes: transferable / negotiable */}
          {match && (match.transferableNotes.length > 0 || match.negotiableNotes.length > 0) && (
            <div className="grid gap-4 lg:grid-cols-2">
              {match.transferableNotes.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Target className="h-4 w-4 text-primary" aria-hidden />
                      Transferable strengths
                    </CardTitle>
                    <CardDescription>Partial matches worth surfacing in your application.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NoteList items={match.transferableNotes} />
                  </CardContent>
                </Card>
              )}
              {match.negotiableNotes.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
                      Negotiable — preferred ≠ required, apply anyway
                    </CardTitle>
                    <CardDescription>
                      Missing a preferred qualification is normal. Do not self-reject over these.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NoteList items={match.negotiableNotes} />
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Possible disqualifiers */}
          {match && (
            <Card className="border-destructive/40">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-destructive">
                  <AlertTriangle className="h-4 w-4" aria-hidden />
                  Potentially disqualifying — read carefully
                </CardTitle>
                <CardDescription>
                  Hard requirements (education, certifications, experience depth) with no evidence on file.
                  Address them honestly — explain equivalent experience or training — instead of hiding
                  them.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {match.possibleDisqualifiers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    None detected from the required list. This is not a guarantee — employers may apply
                    criteria this tool cannot see.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {match.possibleDisqualifiers.map((d, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {/* Study + resume changes */}
          {match && (match.studyTopics.length > 0 || match.resumeChanges.length > 0) && (
            <div className="grid gap-4 lg:grid-cols-2">
              {match.studyTopics.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <BookOpen className="h-4 w-4 text-primary" aria-hidden />
                      Study before applying
                    </CardTitle>
                    <CardDescription>Missing required topics — close the gap honestly.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NoteList items={match.studyTopics} />
                  </CardContent>
                </Card>
              )}
              {match.resumeChanges.length > 0 && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <PencilLine className="h-4 w-4 text-primary" aria-hidden />
                      Resume modifications to consider
                    </CardTitle>
                    <CardDescription>
                      Wording changes only for things that are already true for you.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NoteList items={match.resumeChanges} />
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Tailored resume copy (never modifies the master) */}
          {match && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wand2 className="h-4 w-4 text-primary" aria-hidden />
                  Create a tailored resume copy
                </CardTitle>
                <CardDescription>
                  Generates a <strong>separate copy</strong> for this job: your master resume is never
                  modified. Skills you genuinely have are surfaced and reordered — nothing is ever invented.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {tailorError && <Alert variant="destructive">{tailorError}</Alert>}
                <Button
                  size="sm"
                  disabled={tailoring}
                  onClick={async () => {
                    setTailoring(true);
                    setTailorError(null);
                    setTailorResult(null);
                    try {
                      const res = await fetch("/api/jobs/tailor", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ text, resumeId }),
                      });
                      const body = await res.json();
                      if (!res.ok) throw new Error(body.error ?? "Tailoring failed");
                      setTailorResult({
                        notes: body.notes ?? [],
                        title: body.resume?.title ?? "Tailored resume",
                        resumeId: body.resume?.id ?? 0,
                      });
                    } catch (err) {
                      setTailorError(err instanceof Error ? err.message : String(err));
                    } finally {
                      setTailoring(false);
                    }
                  }}
                >
                  {tailoring ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Wand2 className="h-4 w-4" aria-hidden />
                  )}
                  Generate tailored copy
                </Button>

                {tailorResult && (
                  <div className="space-y-2 rounded-md border bg-background p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="success">Created</Badge>
                      <span className="text-sm font-medium">{tailorResult.title}</span>
                      <Button asChild size="sm" variant="outline">
                        <a href="/resume-studio">Open in Resume Studio</a>
                      </Button>
                    </div>
                    <ul className="space-y-1">
                      {tailorResult.notes.map((n, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-xs text-muted-foreground">
                          <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /> {n}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Separator />
          <p className="text-xs text-muted-foreground">
            Matching is deterministic keyword + profile matching (no AI involved), so it works offline and
            explains every state. Missing evidence means &quot;unknown&quot; — never a guess in your favor.
          </p>
        </>
      )}
    </div>
  );
}

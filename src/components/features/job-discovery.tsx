"use client";

/**
 * Job Discovery (PROJECT_SPEC §21).
 *
 * Two guaranteed paths, both honest and ToS-safe:
 *  1. A search builder that generates ready-to-click links to legitimate
 *     external job boards (no scraping, no API key, works offline).
 *  2. A manual import + deterministic posting safety checker that flags
 *     WARNING SIGNS with evidence and always shows its disclaimer — it never
 *     declares a company fraudulent.
 * Plus a saved-postings list with per-posting safety reports and fit links.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Info,
  Linkedin,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trash2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, Separator, Skeleton } from "@/components/ui/misc";
import { Checkbox, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/primitives";
import {
  checkPostingSafety,
  type SafetyFlag,
  type SafetyReport,
} from "@/lib/jobs/safety";
import { formatDate, cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Risk / severity presentation — honest wording matters as much as the colors.
// ---------------------------------------------------------------------------

const RISK_META: Record<
  SafetyReport["riskLevel"],
  { variant: "success" | "info" | "warning" | "destructive"; label: string; icon: LucideIcon }
> = {
  clean: { variant: "success", label: "No warning signs found", icon: ShieldCheck },
  caution: { variant: "info", label: "Caution — some warning signs", icon: Info },
  warning: { variant: "warning", label: "Warning — several warning signs", icon: AlertTriangle },
  "high-risk": { variant: "destructive", label: "Multiple serious warning signs", icon: ShieldAlert },
};

const SEVERITY_META: Record<
  SafetyFlag["severity"],
  { icon: LucideIcon; iconClass: string; badge: "destructive" | "warning" | "info"; label: string }
> = {
  high: { icon: ShieldAlert, iconClass: "text-destructive", badge: "destructive", label: "High" },
  medium: { icon: AlertTriangle, iconClass: "text-warning", badge: "warning", label: "Medium" },
  low: { icon: Info, iconClass: "text-primary", badge: "info", label: "Low" },
};

const SEVERITY_RANK: Record<SafetyFlag["severity"], number> = { high: 0, medium: 1, low: 2 };

function sortBySeverity(flags: SafetyFlag[]): SafetyFlag[] {
  return [...flags].sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

/** Same aggregation rule as the checker: any high → high-risk, 2+ medium → warning… */
function riskFromFlags(flags: SafetyFlag[]): SafetyReport["riskLevel"] {
  const high = flags.filter((f) => f.severity === "high").length;
  const medium = flags.filter((f) => f.severity === "medium").length;
  return high > 0 ? "high-risk" : medium >= 2 ? "warning" : flags.length > 0 ? "caution" : "clean";
}

function snippet(text: string, max = 90): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max).trim()}…` : oneLine;
}

/** Hostname of a stored URL, falling back safely when the URL is malformed. */
function hostOf(url: string | null, fallback: string): string {
  if (!url) return fallback;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// External search links (built in the browser — no key, no scraping).
// ---------------------------------------------------------------------------

interface SearchLink {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  url: string;
}

const ARRANGEMENTS = ["Remote", "Hybrid", "On-site", "Entry level", "Fresh graduate"] as const;

function buildSearchLinks(role: string, location: string, arrangement: string): SearchLink[] {
  const level = arrangement === "any" ? "" : arrangement;
  const keywords = [role.trim(), level].filter(Boolean).join(" ");
  const kw = encodeURIComponent(keywords);
  const locRaw = location.trim();
  const loc = encodeURIComponent(locRaw || "Philippines");
  const jobstreetParams = `keywords=${kw}${locRaw ? `&location=${loc}` : ""}`;
  return [
    {
      id: "jobstreet",
      name: "JobStreet Philippines",
      description: "The largest job board in the Philippines.",
      icon: Briefcase,
      url: `https://ph.jobstreet.com/jobs?${jobstreetParams}`,
    },
    {
      id: "indeed",
      name: "Indeed Philippines",
      description: "Aggregated listings from company sites and other boards.",
      icon: Search,
      url: `https://ph.indeed.com/jobs?q=${kw}&l=${loc}`,
    },
    {
      id: "kalibrr",
      name: "Kalibrr",
      description: "PH-focused job board with direct online applications.",
      icon: Building2,
      url: `https://www.kalibrr.com/job-board/te?keywords=${kw}${locRaw ? `&location=${loc}` : ""}`,
    },
    {
      id: "linkedin",
      name: "LinkedIn Jobs",
      description: "Professional-network listings — good for remote roles too.",
      icon: Linkedin,
      url: `https://www.linkedin.com/jobs/search?keywords=${kw}&location=${loc}`,
    },
    {
      id: "philjobnet",
      name: "PhilJobNet",
      description: "The Department of Labor and Employment's official job portal — search directly on the site.",
      icon: Globe,
      url: "https://www.philjobnet.gov.ph",
    },
  ];
}

// ---------------------------------------------------------------------------
// Safety report rendering — the disclaimer is ALWAYS shown.
// ---------------------------------------------------------------------------

function SafetyReportView({ report }: { report: SafetyReport }) {
  const risk = RISK_META[report.riskLevel];
  const RiskIcon = risk.icon;
  const flags = sortBySeverity(report.flags);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={risk.variant}>
          <RiskIcon className="mr-1 h-3.5 w-3.5" aria-hidden />
          {risk.label}
        </Badge>
        <Badge variant="outline">{report.flags.length} warning sign{report.flags.length === 1 ? "" : "s"}</Badge>
        <Badge variant="outline">{report.positiveSignals.length} positive signal{report.positiveSignals.length === 1 ? "" : "s"}</Badge>
      </div>

      {flags.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Warning signs — ordered by severity
          </p>
          {flags.map((flag) => {
            const meta = SEVERITY_META[flag.severity];
            const FlagIcon = meta.icon;
            return (
              <div key={flag.id} className="rounded-md border bg-background p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="flex min-w-[12rem] flex-1 items-start gap-2 text-sm font-medium">
                    <FlagIcon className={cn("mt-0.5 h-4 w-4 shrink-0", meta.iconClass)} aria-hidden />
                    {flag.title}
                  </p>
                  <Badge variant={meta.badge}>{meta.label}</Badge>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{flag.detail}</p>
                {flag.evidence && (
                  <blockquote className="mt-2 rounded-md border-l-2 border-warning/60 bg-muted/60 px-3 py-2 text-xs italic text-muted-foreground">
                    &ldquo;{flag.evidence}&rdquo;
                  </blockquote>
                )}
              </div>
            );
          })}
        </div>
      )}

      {report.positiveSignals.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Positive signals</p>
          <ul className="space-y-1.5">
            {report.positiveSignals.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* The disclaimer is part of every report — never omitted. */}
      <Alert variant="info">
        <span className="inline-flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{report.disclaimer}</span>
        </span>
      </Alert>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skeletons
// ---------------------------------------------------------------------------

function ResultSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Checking the posting">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

function SavedListSkeleton() {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading saved postings">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Saved posting shape (mirrors GET /api/jobs/safety)
// ---------------------------------------------------------------------------

interface SavedPosting {
  id: number;
  title: string;
  companyName: string;
  source: string;
  url: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  description: string | null;
  safetyFlags: SafetyFlag[];
  importedAt: number;
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function JobDiscoveryView() {
  // Search builder
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("");
  const [arrangement, setArrangement] = useState("");

  // Manual import + safety check
  const [text, setText] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [postingUrl, setPostingUrl] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [saveToTracker, setSaveToTracker] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ report: SafetyReport; jobPostingId: number | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Saved postings
  const [postings, setPostings] = useState<SavedPosting[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<{ id: number; report: SafetyReport } | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadPostings = async () => {
    setListError(null);
    setPostings(null);
    try {
      const res = await fetch("/api/jobs/safety");
      const body: { postings?: SavedPosting[]; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load saved postings");
      setPostings(body.postings ?? []);
    } catch (err) {
      setListError(err instanceof Error ? err.message : String(err));
      setPostings([]);
    }
  };

  useEffect(() => {
    void loadPostings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const textTooShort = text.trim().length < 30;

  const runCheck = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/jobs/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          contactEmail: contactEmail.trim() || undefined,
          companyName: companyName.trim() || undefined,
          postingUrl: postingUrl.trim() || undefined,
          salaryMin: salaryMin.trim() === "" ? undefined : Number(salaryMin),
          salaryMax: salaryMax.trim() === "" ? undefined : Number(salaryMax),
          save: saveToTracker || undefined,
        }),
      });
      const body: { safety?: SafetyReport; jobPostingId?: number; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Safety check failed");
      if (!body.safety) throw new Error("The safety check returned no report.");
      setResult({ report: body.safety, jobPostingId: body.jobPostingId ?? null });
      if (saveToTracker) void loadPostings();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  const deletePosting = async (id: number) => {
    if (!window.confirm("Remove this saved posting from your tracker?")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/jobs/safety?id=${id}`, { method: "DELETE" });
      const body: { error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      setPostings((prev) => (prev ? prev.filter((p) => p.id !== id) : prev));
      setExpanded((prev) => (prev?.id === id ? null : prev));
    } catch (err) {
      setListError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeletingId(null);
    }
  };

  /** Re-run the same deterministic checker on the stored description. */
  const toggleStoredReport = (p: SavedPosting) => {
    if (expanded?.id === p.id) {
      setExpanded(null);
      return;
    }
    const report = checkPostingSafety({
      text: p.description?.trim() || p.title,
      companyName: p.companyName,
      postingUrl: p.url,
      salaryMin: p.salaryMin,
      salaryMax: p.salaryMax,
    });
    setExpanded({ id: p.id, report });
  };

  const sendToJobMatching = (jobText: string) => {
    try {
      window.sessionStorage.setItem("cf-jd-text", jobText);
    } catch {
      // sessionStorage can be unavailable — the link still works, the user just pastes.
    }
  };

  const links = buildSearchLinks(role, location, arrangement);

  return (
    <div className="space-y-4">
      {/* ---------------------------------------------------------------- */}
      {/* Honest banner — always first                                     */}
      {/* ---------------------------------------------------------------- */}
      <Alert variant="warning">
        <span className="inline-flex items-start gap-2">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong>No tool can guarantee a posting is safe or a company is legitimate.</strong> Never pay
            money to apply. Never share banking credentials, OTPs, or government ID numbers before a
            signed, verified offer. Verify companies through SEC/DTI registration and their official
            website.
          </span>
        </span>
      </Alert>

      {/* ---------------------------------------------------------------- */}
      {/* External search links                                            */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle>Find openings on job sites you already trust</CardTitle>
          <CardDescription>
            Build a search once, then open it on JobStreet, Indeed, Kalibrr, LinkedIn Jobs and PhilJobNet.
            The links are generated in your browser — no API key, no account, nothing scraped.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="jd-role">Role keywords</Label>
              <Input
                id="jd-role"
                placeholder="e.g. junior web developer"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jd-location">Location</Label>
              <Input
                id="jd-location"
                placeholder="e.g. Makati, Cebu, Remote"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jd-arrangement">Arrangement / level</Label>
              <Select value={arrangement} onValueChange={setArrangement}>
                <SelectTrigger id="jd-arrangement">
                  <SelectValue placeholder="Any arrangement" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">Any arrangement</SelectItem>
                  {ARRANGEMENTS.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {links.map((s) => {
              const SiteIcon = s.icon;
              return (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-start gap-3 rounded-md border bg-background p-3 transition-colors hover:border-primary/50 hover:bg-accent/40"
                >
                  <SiteIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      {s.name}
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{s.description}</span>
                  </span>
                </a>
              );
            })}
          </div>

          <Alert variant="info">
            <span className="inline-flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                External site — opens in a new tab. CareerForge respects each site&apos;s terms of service
                and does not scrape or bypass access restrictions; copy promising postings here to analyze
                them safely.
              </span>
            </span>
          </Alert>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Manual import + safety check                                     */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle>Check a posting for warning signs</CardTitle>
          <CardDescription>
            Paste the job posting text (and optionally the contact email, posting URL and salary range).
            The checker reports warning signs with evidence from the text — it never declares a company
            fraudulent, and its disclaimer is always shown with the results.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && (
            <Alert variant="destructive">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">The safety check could not run.</p>
                  <p className="mt-1">{error}</p>
                </div>
                <Button variant="outline" size="sm" onClick={runCheck} disabled={running || textTooShort}>
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  Retry
                </Button>
              </div>
            </Alert>
          )}

          <div className="space-y-1">
            <Label htmlFor="jd-text">Job posting text</Label>
            <Textarea
              id="jd-text"
              rows={10}
              placeholder={
                "Paste the full posting here, including any contact instructions. Example:\n\nHiring: Data Entry Clerks (Part-time)\nEarn up to PHP 3,000 per day, guaranteed. Limited slots — first 10 applicants only.\nSend your SSS number and a PHP 500 processing fee to hr@gmail.com to reserve your slot."
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {textTooShort && text.trim().length > 0
                  ? "Paste at least 30 characters of the posting to check."
                  : "Tip: include the contact instructions and any pay claims — that is where warning signs usually live."}
              </span>
              <span className="tabular-nums">{text.length.toLocaleString()} / 30,000</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="jd-company">Company name (optional)</Label>
              <Input
                id="jd-company"
                placeholder="e.g. Acme Services Inc."
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jd-email">Contact email (optional)</Label>
              <Input
                id="jd-email"
                type="email"
                placeholder="e.g. hr@company.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jd-url">Posting URL (optional)</Label>
              <Input
                id="jd-url"
                type="url"
                placeholder="https://…"
                value={postingUrl}
                onChange={(e) => setPostingUrl(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jd-salary-min">Salary from (₱, optional)</Label>
              <Input
                id="jd-salary-min"
                type="number"
                min={0}
                step={1000}
                placeholder="e.g. 20000"
                value={salaryMin}
                onChange={(e) => setSalaryMin(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="jd-salary-max">Salary to (₱, optional)</Label>
              <Input
                id="jd-salary-max"
                type="number"
                min={0}
                step={1000}
                placeholder="e.g. 30000"
                value={salaryMax}
                onChange={(e) => setSalaryMax(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={saveToTracker}
              onCheckedChange={(v) => setSaveToTracker(v === true)}
              aria-label="Save this posting to the tracker"
            />
            <span>Save to tracker — store this posting and its safety flags in my CareerForge database</span>
          </label>

          <div>
            <Button onClick={runCheck} disabled={running || textTooShort}>
              {running ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden />
              )}
              Check this posting
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Safety report                                                    */}
      {/* ---------------------------------------------------------------- */}
      {running ? (
        <ResultSkeleton />
      ) : result ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Safety report</CardTitle>
            <CardDescription>
              Deterministic warning-sign detection from the pasted text — every flag quotes the evidence it
              matched. A clean result is not a guarantee of safety; the disclaimer below applies to every
              report.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {result.jobPostingId != null && (
              <Alert variant="success">
                Saved to your tracker (posting #{result.jobPostingId}) — see it in the saved postings list
                below.
              </Alert>
            )}
            <SafetyReportView report={result.report} />
            <Separator />
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <Link
                  href="/job-matching"
                  onClick={() => sendToJobMatching(text)}
                >
                  <Target className="h-4 w-4" aria-hidden />
                  Send to Job Matching
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground">
                Paste the same text in Job Matching to analyze fit against your resume and profile.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="mx-auto max-w-xl text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-primary" aria-hidden />
              <p className="mt-2 font-medium">No posting checked yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Paste a posting above and press <strong>Check this posting</strong> to see:
              </p>
              <ul className="mt-3 space-y-1.5 text-left text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  An overall risk level and every warning sign found, ordered by severity.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  The exact evidence each warning sign matched — plus positive signals worth noting.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  The checker&apos;s disclaimer, every time: warning signs are not a verdict.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Saved postings                                                   */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle>Saved postings</CardTitle>
          <CardDescription>
            Postings you saved here, newest first. Re-open the full safety report at any time, or check
            profile fit in Job Matching using the posting&apos;s description.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {listError && (
            <Alert variant="destructive">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p>{listError}</p>
                <Button variant="outline" size="sm" onClick={loadPostings}>
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  Retry
                </Button>
              </div>
            </Alert>
          )}

          {postings === null ? (
            <SavedListSkeleton />
          ) : postings.length === 0 ? (
            <div className="mx-auto max-w-xl py-6 text-center">
              <Briefcase className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-2 font-medium">No saved postings yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Run a safety check with <strong>Save to tracker</strong> ticked to keep postings (and their
                safety flags) here for later review.
              </p>
            </div>
          ) : (
            postings.map((p) => {
              const risk = riskFromFlags(p.safetyFlags);
              const riskMeta = RISK_META[risk];
              const RiskIcon = riskMeta.icon;
              return (
                <div key={p.id} className="rounded-md border bg-background p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-[12rem] flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-medium">
                        <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        {p.companyName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{snippet(p.title)}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        {p.salaryMin != null || p.salaryMax != null ? (
                          <span className="inline-flex items-center gap-1">
                            <Wallet className="h-3.5 w-3.5" aria-hidden />
                            {p.salaryMin != null && p.salaryMax != null
                              ? `${p.salaryCurrency} ${p.salaryMin.toLocaleString()} – ${p.salaryMax.toLocaleString()}`
                              : p.salaryMin != null
                                ? `${p.salaryCurrency} ${p.salaryMin.toLocaleString()}+`
                                : `up to ${p.salaryCurrency} ${(p.salaryMax ?? 0).toLocaleString()}`}
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden />
                          {hostOf(p.url, p.source)}
                        </span>
                        <span>Saved {formatDate(p.importedAt)}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={riskMeta.variant}>
                        <RiskIcon className="mr-1 h-3.5 w-3.5" aria-hidden />
                        {riskMeta.label}
                      </Badge>
                      <Badge variant="outline">
                        {p.safetyFlags.length} flag{p.safetyFlags.length === 1 ? "" : "s"}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => toggleStoredReport(p)}>
                      <ShieldCheck className="h-4 w-4" aria-hidden />
                      {expanded?.id === p.id ? "Hide safety report" : "Open safety report again"}
                    </Button>
                    <Button asChild variant="outline" size="sm" disabled={!p.description?.trim()}>
                      <Link
                        href="/job-matching"
                        onClick={() => sendToJobMatching(p.description ?? "")}
                        title={
                          p.description?.trim()
                            ? "Paste the posting description in Job Matching to analyze fit"
                            : "No stored description for this posting"
                        }
                      >
                        <Target className="h-4 w-4" aria-hidden />
                        Check my fit
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => deletePosting(p.id)}
                      disabled={deletingId === p.id}
                    >
                      {deletingId === p.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Trash2 className="h-4 w-4" aria-hidden />
                      )}
                      Delete
                    </Button>
                  </div>

                  {expanded?.id === p.id && (
                    <div className="mt-3 border-t pt-3">
                      <SafetyReportView report={expanded.report} />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Separator />
      <p className="text-xs text-muted-foreground">
        The safety checker is deterministic (no AI involved), works fully offline, and reports warning
        signs with evidence instead of verdicts. It cannot confirm that a company or posting is
        legitimate — verify independently before you apply or share any personal information.
      </p>
    </div>
  );
}

"use client";

/**
 * AI Company Research Center (spec §10): real web research with a DETERMINISTIC,
 * evidence-only report. This feature is deliberately scrupulous about honesty:
 * - every finding carries a confidence badge and a Verified (fetched/official)
 *   vs "AI estimate / unverified" badge, plus its source link and research date;
 * - topics without evidence show "No reliable public information found" instead
 *   of guesses;
 * - interview questions are split into publicly reported (source-linked) and
 *   AI-generated practice questions, which are explicitly NOT the company's
 *   actual questions;
 * - manual paste keeps the whole feature working when sites or search block
 *   automated access (the guaranteed-offline path).
 */
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/misc";
import { cn, formatDate, formatDateTime } from "@/lib/utils";

// ---------------------------------------------------------------------------
// API shapes (mirroring the /api/research DTOs)
// ---------------------------------------------------------------------------

type Confidence = "high" | "medium" | "low";
type SourceStatus = "fetched" | "error" | "snippet" | "manual";

interface ResearchFinding {
  topic: string;
  finding: string | null;
  note?: string;
  confidence: Confidence;
  verified: boolean;
  sourceUrl: string | null;
  sourceTitle: string | null;
  sourceKind?: "fetched" | "snippet" | "manual" | "ai";
  researchedAt: number;
}

interface ReportedQuestion {
  question: string;
  sourceUrl: string | null;
  sourceTitle: string | null;
}

interface PracticeQuestion {
  question: string;
  why: string | null;
}

interface ResearchReport {
  companyName: string;
  researchedAt: number;
  engine: "deterministic" | "deterministic+ai";
  findings: ResearchFinding[];
  aiSummary: string | null;
  interviewQuestions: { reported: ReportedQuestion[]; practice: PracticeQuestion[] };
  searchErrors: string[];
}

interface SourceDto {
  url: string;
  title: string | null;
  publishedAt: string | null;
  confidence: Confidence;
  snippet: string | null;
  verified: boolean;
  status: SourceStatus;
}

interface CompanyDto {
  id: number;
  name: string;
  website: string | null;
  careersPage: string | null;
  linkedinUrl: string | null;
}

interface ResearchResult {
  report: ResearchReport;
  sources: SourceDto[];
  company: CompanyDto;
}

interface SavedResearchItem {
  id: number;
  companyId: number;
  companyName: string;
  status: string;
  provider: string | null;
  researchedAt: number;
  findingCount: number;
  verifiedCount: number;
  company: {
    id: number;
    name: string;
    website: string | null;
    careersPage: string | null;
    linkedinUrl: string | null;
  };
}

interface AiStatus {
  configured: boolean;
  searchConfigured: boolean;
  searchProvider: string;
  providerLabel: string | null;
}

interface ResearchPayload {
  companyName: string;
  website: string;
  careersPage: string;
  linkedinUrl: string;
  jobPostingUrl: string;
  manualText: string;
  useAi: boolean;
}

/** Must match the topic labels produced by POST /api/research. */
const TOPICS = [
  "Company overview",
  "Products/services",
  "Industry & size",
  "PH locations",
  "Mission/values",
  "Recent developments",
  "Tech stack",
  "Hiring process",
  "Interview experiences",
  "Salary info",
  "Culture",
  "Work arrangements",
];

const NO_EVIDENCE_NOTE = "No reliable public information found — verify in the interview.";

function confidenceVariant(confidence: Confidence): "success" | "info" | "optional" {
  if (confidence === "high") return "success";
  if (confidence === "medium") return "info";
  return "optional";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CompanyResearchView() {
  // Form state
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [careersPage, setCareersPage] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [jobPostingUrl, setJobPostingUrl] = useState("");
  const [manualText, setManualText] = useState("");
  const [useAi, setUseAi] = useState(false);

  // Data state
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [aiWarning, setAiWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedResearchItem[] | null>(null);
  const [loadingSavedId, setLoadingSavedId] = useState<number | null>(null);

  const loadSaved = useCallback(async () => {
    try {
      const res = await fetch("/api/research");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load saved research.");
      setSaved((body.research ?? []) as SavedResearchItem[]);
    } catch {
      // Keep the list usable even if loading fails; a refresh will retry.
      setSaved((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((body) => {
        const ai = body?.ai as Partial<AiStatus> | undefined;
        setAiStatus({
          configured: Boolean(ai?.configured),
          searchConfigured: Boolean(ai?.searchConfigured),
          searchProvider: typeof ai?.searchProvider === "string" ? ai.searchProvider : "none",
          providerLabel: ai?.providerLabel ?? null,
        });
      })
      .catch(() => setAiStatus({ configured: false, searchConfigured: false, searchProvider: "none", providerLabel: null }));
    void loadSaved();
  }, [loadSaved]);

  const runResearch = async (payload: ResearchPayload) => {
    setRunning(true);
    setError(null);
    setAiWarning(null);
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Research failed.");
      setResult({ report: body.report, sources: body.sources, company: body.company });
      setAiWarning(body.aiWarning ?? null);
      void loadSaved(); // saving happens server-side on every run
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      setError("Company name is required — it is the only required field.");
      return;
    }
    void runResearch({
      companyName: companyName.trim(),
      website: website.trim(),
      careersPage: careersPage.trim(),
      linkedinUrl: linkedinUrl.trim(),
      jobPostingUrl: jobPostingUrl.trim(),
      manualText: manualText.trim(),
      useAi,
    });
  };

  const openSaved = async (item: SavedResearchItem) => {
    setLoadingSavedId(item.id);
    setError(null);
    setAiWarning(null);
    try {
      const res = await fetch(`/api/research/${item.id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load the saved report.");
      const company: CompanyDto = body.company ?? {
        id: item.companyId,
        name: item.companyName,
        website: item.company.website,
        careersPage: item.company.careersPage,
        linkedinUrl: item.company.linkedinUrl,
      };
      setResult({ report: body.research.report, sources: body.sources, company });
      // Prefill the form so Refresh re-runs exactly this company.
      setCompanyName(company.name ?? "");
      setWebsite(company.website ?? "");
      setCareersPage(company.careersPage ?? "");
      setLinkedinUrl(company.linkedinUrl ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingSavedId(null);
    }
  };

  const refreshSaved = (item: SavedResearchItem) => {
    void runResearch({
      companyName: item.companyName,
      website: item.company.website ?? "",
      careersPage: item.company.careersPage ?? "",
      linkedinUrl: item.company.linkedinUrl ?? "",
      jobPostingUrl: "",
      manualText: "",
      useAi,
    });
  };

  const aiAvailable = Boolean(aiStatus?.configured);
  const searchAvailable = Boolean(aiStatus?.searchConfigured);
  const knownTopics = new Set(TOPICS);
  const extraTopics = result
    ? Array.from(new Set(result.report.findings.map((f) => f.topic).filter((t) => !knownTopics.has(t))))
    : [];

  const renderTopicCard = (topic: string) => {
    if (!result) return null;
    const topicFindings = result.report.findings.filter((f) => f.topic === topic);
    const evidence = topicFindings.filter((f) => f.finding);
    return (
      <Card key={topic} className="flex flex-col">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">{topic}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {evidence.length === 0 ? (
            <p className="text-sm italic text-muted-foreground">
              {topicFindings.find((f) => f.note)?.note ?? NO_EVIDENCE_NOTE}
            </p>
          ) : (
            evidence.map((f, i) => (
              <div key={`${topic}-${i}`} className="rounded-md border bg-background p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={confidenceVariant(f.confidence)}>{f.confidence} confidence</Badge>
                  {f.verified ? (
                    <Badge variant="success">Verified</Badge>
                  ) : f.sourceKind === "ai" ? (
                    <Badge variant="warning">AI estimate / unverified</Badge>
                  ) : (
                    <Badge variant="warning">Unverified</Badge>
                  )}
                </div>
                <p className="mt-2 text-sm">{f.finding}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {f.sourceUrl ? (
                    <a
                      href={f.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                    >
                      {f.sourceTitle ?? f.sourceUrl}
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  ) : (
                    <span>{f.sourceTitle ?? "Manual paste"}</span>
                  )}
                  <span>Researched {formatDate(f.researchedAt)}</span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <p className="font-medium">Research could not run.</p>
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

      {/* Honesty banner (spec §10) */}
      <Alert>
        <span className="inline-flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="font-medium">How to read this research:</span> Verified facts come from fetched public
            sources; estimates are labeled. Interview questions from the web are publicly reported, not guaranteed.
            When reliable information is missing, the report says so instead of guessing.
          </span>
        </span>
      </Alert>

      {aiStatus && !searchAvailable && (
        <Alert variant="warning">
          <span className="inline-flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <span className="font-medium">Web search is not configured</span> (set <code>SEARCH_PROVIDER</code> and
              its API key in .env to enable automated discovery). This page still works: URLs you provide are fetched
              directly, and manual paste below always works — no search needed.
            </span>
          </span>
        </Alert>
      )}

      {/* Input form */}
      <Card>
        <CardHeader>
          <CardTitle>Research a company</CardTitle>
          <CardDescription>
            Company name is required. URLs and manual paste add evidence — the more you provide, the more the report can
            actually verify. Every run is saved automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="cr-company">Company name (required)</Label>
                <Input
                  id="cr-company"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Accenture Philippines"
                  maxLength={200}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cr-website">Website (optional)</Label>
                <Input
                  id="cr-website"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://company.com"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cr-careers">Careers page (optional)</Label>
                <Input
                  id="cr-careers"
                  type="url"
                  value={careersPage}
                  onChange={(e) => setCareersPage(e.target.value)}
                  placeholder="https://company.com/careers"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cr-linkedin">LinkedIn URL (optional)</Label>
                <Input
                  id="cr-linkedin"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/company/…"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="cr-job">Job posting URL (optional)</Label>
                <Input
                  id="cr-job"
                  type="url"
                  value={jobPostingUrl}
                  onChange={(e) => setJobPostingUrl(e.target.value)}
                  placeholder="https://…"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="cr-manual">Manual paste (optional — always works)</Label>
              <Textarea
                id="cr-manual"
                rows={7}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Paste the careers page, a job posting, or an interview-experience write-up here…"
              />
              <p className="text-xs text-muted-foreground">
                If a site blocks automated access, paste its content here — this always works. Pasted text is used as
                evidence but labeled unverified, since we cannot check where it came from.
              </p>
            </div>

            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={useAi}
                disabled={!aiAvailable}
                onChange={(e) => setUseAi(e.target.checked)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                Use AI synthesis (requires configured AI provider)
                {!aiAvailable && (
                  <span className="ml-1 text-xs text-muted-foreground">
                    — unavailable until an AI provider is configured (Settings → AI). Everything else on this page works
                    without it.
                  </span>
                )}
                {aiAvailable && (
                  <span className="block text-xs text-muted-foreground">
                    AI output is always labeled as an estimate and never replaces the verified findings.
                  </span>
                )}
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={running}>
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Search className="h-4 w-4" aria-hidden />
                )}
                Run research
              </Button>
              <p className="text-xs text-muted-foreground">
                Web search needs internet; manual paste works offline.
              </p>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Running skeleton */}
      {running && (
        <Card>
          <CardContent className="space-y-3 pt-6" aria-busy="true">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Researching public sources — searching, fetching pages, and matching evidence. This can take up to a
              minute.
            </div>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </CardContent>
        </Card>
      )}

      {/* Report */}
      {result && !running && (
        <>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" aria-hidden />
                {result.report.companyName}
              </CardTitle>
              <CardDescription>
                Researched {formatDateTime(result.report.researchedAt)} · saved automatically · use Refresh in Saved
                research below to re-run.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">
                  Engine: {result.report.engine === "deterministic" ? "deterministic (offline)" : result.report.engine}
                </Badge>
                <Badge variant="outline">
                  Search: {aiStatus && !searchAvailable ? `${aiStatus.searchProvider} (not configured)` : "web search"}
                </Badge>
                <Badge variant="success">
                  {result.report.findings.filter((f) => f.finding && f.verified).length} verified findings
                </Badge>
                <Badge variant="warning">
                  {result.report.findings.filter((f) => f.finding && !f.verified).length} unverified/estimate
                </Badge>
              </div>

              {result.report.aiSummary && (
                <div className="rounded-md border border-warning/40 bg-warning/10 p-3">
                  <p className="text-xs font-semibold uppercase text-warning">
                    AI synthesis — estimate, not verified facts
                  </p>
                  <p className="mt-1 text-sm">{result.report.aiSummary}</p>
                </div>
              )}

              {result.report.searchErrors.length > 0 && (
                <Alert variant="warning">
                  <p className="font-medium">Parts of the web research could not run:</p>
                  <ul className="mt-1 list-disc pl-5 text-xs">
                    {result.report.searchErrors.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Topic cards — every topic always rendered, with honest gaps */}
          <div className="grid gap-4 md:grid-cols-2">
            {TOPICS.map((topic) => renderTopicCard(topic))}
            {extraTopics.map((topic) => renderTopicCard(topic))}
          </div>

          {/* Interview questions — two clearly separated groups */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden />
                Interview questions
              </CardTitle>
              <CardDescription>
                Two separate groups: public reports found on the web, and AI practice questions. They are never the
                same thing.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <p className="section-title">Publicly reported by candidates (source-linked)</p>
                <p className="text-xs text-muted-foreground">
                  Found on public web pages. Publicly reported, not guaranteed to be this company&apos;s actual
                  questions.
                </p>
                {result.report.interviewQuestions.reported.length === 0 ? (
                  <p className="mt-2 text-sm italic text-muted-foreground">
                    No publicly reported interview questions were found in the collected sources. Try manual paste from
                    an interview-experience write-up or review site.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {result.report.interviewQuestions.reported.map((q, i) => (
                      <li key={i} className="rounded-md border bg-background p-3">
                        <p className="text-sm">{q.question}</p>
                        {q.sourceUrl ? (
                          <a
                            href={q.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs text-primary underline underline-offset-2"
                          >
                            {q.sourceTitle ?? q.sourceUrl}
                            <ExternalLink className="h-3 w-3" aria-hidden />
                          </a>
                        ) : (
                          <p className="mt-1 text-xs text-muted-foreground">{q.sourceTitle ?? "Manual paste"}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {result.report.interviewQuestions.practice.length > 0 && (
                <div>
                  <p className="section-title">AI-generated practice questions (NOT the company&apos;s actual questions)</p>
                  <p className="text-xs text-muted-foreground">
                    Generated by AI from the research context for practice only. The company has not been shown these,
                    and they are not reported interview questions.
                  </p>
                  <ul className="mt-2 space-y-2">
                    {result.report.interviewQuestions.practice.map((q, i) => (
                      <li key={i} className="rounded-md border bg-background p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="warning">AI estimate</Badge>
                        </div>
                        <p className="mt-2 text-sm">{q.question}</p>
                        {q.why && <p className="mt-1 text-xs text-muted-foreground">Why practice it: {q.why}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Sources */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Sources ({result.sources.length})</CardTitle>
              <CardDescription>
                Everything actually collected for this run. Blocked pages are shown as errors instead of hidden.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {result.sources.length === 0 ? (
                <p className="text-sm text-muted-foreground">No sources were collected for this run.</p>
              ) : (
                result.sources.map((s, i) => (
                  <div key={`${s.url}-${i}`} className="rounded-md border bg-background p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {s.status === "fetched" && <Badge variant="success">Fetched</Badge>}
                      {s.status === "error" && <Badge variant="critical">Fetch failed / blocked</Badge>}
                      {s.status === "snippet" && <Badge variant="outline">Search snippet</Badge>}
                      {s.status === "manual" && <Badge variant="info">Manual paste</Badge>}
                      <Badge variant="outline">{s.confidence} confidence</Badge>
                      {s.verified ? (
                        <Badge variant="success">Verified source</Badge>
                      ) : (
                        <Badge variant="warning">Unverified</Badge>
                      )}
                    </div>
                    <p className="mt-1.5 text-sm">
                      {s.url.startsWith("http") ? (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                        >
                          {s.title ?? s.url}
                          <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      ) : (
                        <span className="font-medium">{s.title ?? s.url}</span>
                      )}
                    </p>
                    {s.publishedAt && <p className="text-xs text-muted-foreground">Published {s.publishedAt}</p>}
                    {s.snippet && <p className="mt-1 text-xs text-muted-foreground">{s.snippet}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Saved research */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-primary" aria-hidden />
            Saved research
          </CardTitle>
          <CardDescription>
            Click a company to open its saved report. Every run is saved automatically; Refresh re-runs the research for
            that company.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {saved === null ? (
            <>
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </>
          ) : saved.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No saved research yet — run your first research above and it will be saved automatically.
            </p>
          ) : (
            saved.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "flex flex-wrap items-center gap-2 rounded-md border bg-background p-3",
                  result && result.company.id === item.companyId && "border-primary"
                )}
              >
                <button
                  type="button"
                  onClick={() => void openSaved(item)}
                  disabled={loadingSavedId === item.id}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm font-medium">{item.companyName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(item.researchedAt)} · {item.verifiedCount} of {item.findingCount} findings verified
                  </p>
                </button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void openSaved(item)}
                  disabled={loadingSavedId === item.id}
                >
                  {loadingSavedId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  )}
                  Open
                </Button>
                <Button size="sm" variant="outline" onClick={() => refreshSaved(item)} disabled={running}>
                  {running ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                  )}
                  Refresh
                </Button>
              </div>
            ))
          )}
          <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            Reports keep their original research dates and source links, so old claims stay auditable.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

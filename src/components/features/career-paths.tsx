"use client";

/**
 * Career Path Recommendation Engine (PROJECT_SPEC §16).
 *
 * Renders the deterministic ranking from GET /api/careers: evidence-based
 * compatibility estimates, learnable skill gaps, entry requirements, roadmap
 * topics, project ideas, preparation estimates with their assumptions, and the
 * salary note (no salary figures are hardcoded anywhere in this app).
 * Honesty rules: a low score is NOT a verdict — it never uses destructive
 * colours, missing skills are framed as learnable gaps, and the disclaimer on
 * how each estimate is built is always one click away.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Compass,
  GraduationCap,
  Info,
  Lightbulb,
  Scale,
  Target,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/misc";
import { Checkbox } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Response shapes (mirror src/lib/careers/paths.ts PathMatch / CareerPath)
// ---------------------------------------------------------------------------

interface CareerPathDto {
  id: string;
  title: string;
  family: "support" | "development" | "qa" | "data" | "network" | "operations";
  description: string;
  coreSkills: string[];
  niceToHave: string[];
  entryRequirements: string[];
  roadmapTopics: string[];
  projectIdeas: string[];
  prepWeeks: { fullTime: number; partTime: number; assumptions: string };
  salaryNote: string;
}

interface PathMatchDto {
  path: CareerPathDto;
  compatibility: number;
  matchedSkills: string[];
  missingSkills: string[];
  evidenceNotes: string[];
  reasons: string[];
  disclaimer: string;
}

const FAMILY_LABELS: Record<CareerPathDto["family"], string> = {
  support: "IT Support",
  development: "Development",
  qa: "Quality Assurance",
  data: "Data",
  network: "Network & Security",
  operations: "IT Operations",
};

/**
 * Compatibility colour thresholds: >= 70 success, 40-69 warning, below 40
 * muted. Low compatibility is never destructive — it is an estimate of how much
 * of your recorded evidence already matches, not a judgment of potential.
 */
function scoreColor(score: number): string {
  if (score >= 70) return "text-success";
  if (score >= 40) return "text-warning";
  return "text-muted-foreground";
}

const VISIBLE_COUNT = 5;
const MAX_COMPARE = 4;

export function CareerPathsView() {
  const [matches, setMatches] = useState<PathMatchDto[] | null>(null);
  const [disclaimer, setDisclaimer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/careers")
      .then((res) => res.json())
      .then((body: { matches?: PathMatchDto[]; disclaimer?: string; error?: string }) => {
        if (body.error) throw new Error(body.error);
        setMatches(body.matches ?? []);
        setDisclaimer(body.disclaimer ?? "");
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const visible = useMemo(
    () => (matches ? (showAll ? matches : matches.slice(0, VISIBLE_COUNT)) : []),
    [matches, showAll]
  );

  const compared = useMemo(
    () => selected.map((id) => matches?.find((m) => m.path.id === id)).filter((m): m is PathMatchDto => Boolean(m)),
    [selected, matches]
  );

  const toggleCompare = (pathId: string) => {
    setSelected((prev) => {
      if (prev.includes(pathId)) return prev.filter((id) => id !== pathId);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, pathId];
    });
  };

  if (error) {
    return (
      <Alert variant="destructive">
        <p className="font-medium">Career matches could not be loaded.</p>
        <p className="mt-1">{error}</p>
      </Alert>
    );
  }

  if (matches === null) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* How the ranking is built — collapsed by default */}
      <details className="rounded-md border bg-card px-4 py-3 text-sm">
        <summary className="flex cursor-pointer select-none items-center gap-2 font-medium">
          <Info className="h-4 w-4 text-primary" aria-hidden />
          How these estimates are built
          <ChevronDown className="h-4 w-4 opacity-60" aria-hidden />
        </summary>
        <p className="mt-2 text-muted-foreground">{disclaimer}</p>
      </details>

      {/* Compare selection hint */}
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Scale className="h-4 w-4" aria-hidden />
        <span>
          Tick <strong>Compare</strong> on 2–4 paths to see them side by side. Nothing here restricts you
          to one path.
        </span>
        {selected.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
            Clear selection ({selected.length})
          </Button>
        )}
      </div>

      {/* Ranked list */}
      <div className="space-y-4">
        {visible.map((m) => (
          <PathCard
            key={m.path.id}
            match={m}
            compared={selected.includes(m.path.id)}
            compareDisabled={selected.length >= MAX_COMPARE && !selected.includes(m.path.id)}
            onToggleCompare={() => toggleCompare(m.path.id)}
          />
        ))}
      </div>

      {matches.length > VISIBLE_COUNT && (
        <Button variant="outline" className="w-full" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show fewer paths" : `Show all ${matches.length} paths`}
          <ChevronDown className={cn("h-4 w-4 transition-transform", showAll && "rotate-180")} aria-hidden />
        </Button>
      )}

      {/* Side-by-side comparison */}
      {compared.length >= 2 && <ComparisonTable matches={compared} />}
      {compared.length === 1 && (
        <Alert>
          <span className="inline-flex items-start gap-2">
            <Scale className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>Select one more path to unlock the side-by-side comparison (2–4 paths).</span>
          </span>
        </Alert>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Path card
// ---------------------------------------------------------------------------

function PathCard({
  match,
  compared,
  compareDisabled,
  onToggleCompare,
}: {
  match: PathMatchDto;
  compared: boolean;
  compareDisabled: boolean;
  onToggleCompare: () => void;
}) {
  const { path } = match;
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{path.title}</CardTitle>
              <Badge variant="info">{FAMILY_LABELS[path.family]}</Badge>
            </div>
            <CardDescription>{path.description}</CardDescription>
          </div>
          <div className="text-right">
            <p className={cn("text-3xl font-bold tabular-nums", scoreColor(match.compatibility))}>
              {match.compatibility}
              <span className="text-sm font-normal text-muted-foreground">/100</span>
            </p>
            <p className="text-xs text-muted-foreground">compatibility estimate</p>
          </div>
        </div>
        <label className="flex items-center gap-2 pt-1 text-sm">
          <Checkbox checked={compared} disabled={compareDisabled} onCheckedChange={onToggleCompare} />
          <span className={cn(compareDisabled && "text-muted-foreground")}>Compare</span>
        </label>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Matched skills */}
        <div>
          <p className="section-title mb-1.5">Matched core skills</p>
          {match.matchedSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {match.matchedSkills.map((s) => (
                <Badge key={s} variant="success">
                  {s}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              None of this path&apos;s core skills are recorded on your profile/resume yet — every one of them
              is a learnable starting point.
            </p>
          )}
        </div>

        {/* Missing skills — learnable gaps */}
        {match.missingSkills.length > 0 && (
          <div>
            <p className="section-title mb-1.5">Missing skills — learnable gaps</p>
            <div className="flex flex-wrap gap-1.5">
              {match.missingSkills.map((s) => (
                <Badge key={s} variant="warning">
                  {s} <span className="ml-1 font-normal opacity-80">· learnable</span>
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Evidence notes & reasons */}
        {(match.evidenceNotes.length > 0 || match.reasons.length > 0) && (
          <div className="space-y-1.5">
            {match.reasons.map((r) => (
              <p key={r} className="flex items-start gap-2 text-sm">
                <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                {r}
              </p>
            ))}
            {match.evidenceNotes.map((n) => (
              <p key={n} className="flex items-start gap-2 text-sm text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                {n}
              </p>
            ))}
          </div>
        )}

        {/* How this estimate is built */}
        <details className="rounded-md border bg-background px-3 py-2 text-xs">
          <summary className="flex cursor-pointer select-none items-center gap-2 font-medium text-foreground">
            How this estimate is built
            <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden />
          </summary>
          <p className="mt-2 text-muted-foreground">{match.disclaimer}</p>
        </details>

        {/* Entry requirements */}
        <div>
          <p className="section-title mb-1.5">Entry-level requirements</p>
          <ul className="space-y-1">
            {path.entryRequirements.map((r) => (
              <li key={r} className="flex items-start gap-2 text-sm">
                <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </div>

        {/* Roadmap topics — ordered */}
        <div>
          <p className="section-title mb-1.5">Learning roadmap (recommended order)</p>
          <div className="flex flex-wrap gap-1.5">
            {path.roadmapTopics.map((topic, i) => (
              <Badge key={topic} variant="outline">
                <span className="mr-1 tabular-nums text-primary">{i + 1}.</span>
                {topic}
              </Badge>
            ))}
          </div>
        </div>

        {/* Project ideas */}
        <div>
          <p className="section-title mb-1.5">Portfolio project ideas</p>
          <ul className="space-y-1">
            {path.projectIdeas.map((idea) => (
              <li key={idea} className="flex items-start gap-2 text-sm">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden />
                {idea}
              </li>
            ))}
          </ul>
        </div>

        {/* Preparation estimate with its assumptions (mandatory) */}
        <div>
          <p className="section-title mb-1.5">Estimated preparation time</p>
          <p className="text-sm font-medium">
            ≈{path.prepWeeks.fullTime} weeks full-time / ≈{path.prepWeeks.partTime} weeks part-time
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{path.prepWeeks.assumptions}</p>
        </div>

        {/* Salary note — verbatim, no figures invented by this app */}
        <Alert variant="info">
          <span className="inline-flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{path.salaryNote}</span>
          </span>
        </Alert>

        <Button asChild variant="secondary">
          <Link href={`/learning-roadmap?role=${encodeURIComponent(path.title)}`}>
            <Compass className="h-4 w-4" aria-hidden />
            Generate a roadmap for this path
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Side-by-side comparison
// ---------------------------------------------------------------------------

function ComparisonTable({ matches }: { matches: PathMatchDto[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Scale className="h-4 w-4 text-primary" aria-hidden />
          Side-by-side comparison
        </CardTitle>
        <CardDescription>
          {matches.length} selected paths compared on the same evidence. Estimates — not verdicts. Pick
          deliberately; you can pursue more than one path over time.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-40 border-b py-2 pr-3 text-left align-bottom text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Criterion
                </th>
                {matches.map((m) => (
                  <th key={m.path.id} className="border-b py-2 pl-3 text-left align-bottom">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold">{m.path.title}</span>
                      <Badge variant="info">{FAMILY_LABELS[m.path.family]}</Badge>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th className="border-b py-3 pr-3 text-left align-top font-medium text-muted-foreground">
                  Compatibility
                </th>
                {matches.map((m) => (
                  <td key={m.path.id} className="border-b py-3 pl-3 align-top">
                    <span className={cn("text-2xl font-bold tabular-nums", scoreColor(m.compatibility))}>
                      {m.compatibility}
                    </span>
                    <span className="text-xs text-muted-foreground">/100 estimate</span>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="border-b py-3 pr-3 text-left align-top font-medium text-muted-foreground">
                  Core skills matched
                </th>
                {matches.map((m) => (
                  <td key={m.path.id} className="border-b py-3 pl-3 align-top">
                    <div className="flex flex-wrap gap-1">
                      {m.matchedSkills.length > 0 ? (
                        m.matchedSkills.map((s) => (
                          <Badge key={s} variant="success">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">None recorded yet</span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="border-b py-3 pr-3 text-left align-top font-medium text-muted-foreground">
                  Core skills to learn
                </th>
                {matches.map((m) => (
                  <td key={m.path.id} className="border-b py-3 pl-3 align-top">
                    <div className="flex flex-wrap gap-1">
                      {m.missingSkills.length > 0 ? (
                        m.missingSkills.map((s) => (
                          <Badge key={s} variant="warning">
                            {s}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">All core skills recorded</span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="border-b py-3 pr-3 text-left align-top font-medium text-muted-foreground">
                  Prep time
                </th>
                {matches.map((m) => (
                  <td key={m.path.id} className="border-b py-3 pl-3 align-top">
                    <p className="font-medium">
                      ≈{m.path.prepWeeks.fullTime} wks full-time / ≈{m.path.prepWeeks.partTime} wks part-time
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{m.path.prepWeeks.assumptions}</p>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="border-b py-3 pr-3 text-left align-top font-medium text-muted-foreground">
                  Roadmap topics
                </th>
                {matches.map((m) => (
                  <td key={m.path.id} className="border-b py-3 pl-3 align-top">
                    <ol className="space-y-1">
                      {m.path.roadmapTopics.map((topic, i) => (
                        <li key={topic} className="flex items-start gap-1.5 text-xs">
                          <span className="tabular-nums text-primary">{i + 1}.</span>
                          {topic}
                        </li>
                      ))}
                    </ol>
                  </td>
                ))}
              </tr>
              <tr>
                <th className="py-3 pr-3 text-left align-top font-medium text-muted-foreground">Next step</th>
                {matches.map((m) => (
                  <td key={m.path.id} className="py-3 pl-3 align-top">
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/learning-roadmap?role=${encodeURIComponent(m.path.title)}`}>
                        <Target className="h-3.5 w-3.5" aria-hidden />
                        Generate a roadmap for this path
                      </Link>
                    </Button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

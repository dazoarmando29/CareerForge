"use client";

/**
 * Employment Gap Preparation (spec §18) — truthful answer variants for
 * explaining an employment gap, built by lib/interview/answers.buildGapVariants
 * from only the user's own reported facts. Placeholders in [SQUARE BRACKETS]
 * mark facts only the user can supply; this view never invents experience.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, Separator, Skeleton } from "@/components/ui/misc";
import { buildGapVariants } from "@/lib/interview/answers";
import { gapQuestions } from "@/lib/interview/question-bank";
import type { GapAnswerVariant } from "@/types/interview";
import type { ProfileDto } from "@/types/profile";

// ---------------------------------------------------------------------------
// Chip input ("What did you actually do during the gap?")
// ---------------------------------------------------------------------------

function ChipInput({
  id,
  label,
  hint,
  placeholder,
  chips,
  onAdd,
  onRemove,
}: {
  id: string;
  label: string;
  hint?: string;
  placeholder: string;
  chips: string[];
  onAdd: (value: string) => void;
  onRemove: (index: number) => void;
}) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    onAdd(value);
    setDraft("");
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
        />
        <Button variant="outline" onClick={add} aria-label={`Add: ${label}`}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {chips.map((chip, index) => (
            <Badge key={`${chip}-${index}`} variant="secondary" className="gap-1 pr-1">
              {chip}
              <button
                type="button"
                onClick={() => onRemove(index)}
                aria-label={`Remove ${chip}`}
                className="rounded-full p-0.5 hover:bg-background/60"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Variant text with [PLACEHOLDERS] highlighted
// ---------------------------------------------------------------------------

function HighlightedText({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]*\])/g);
  return (
    <p className="whitespace-pre-wrap text-sm leading-relaxed">
      {parts.map((part, index) =>
        /^\[[^\]]*\]$/.test(part) ? (
          <span key={index} className="rounded bg-warning/15 px-1 font-medium text-warning">
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        )
      )}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function GapPrepView() {
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editable facts — everything in the generated variants comes from these.
  const [activities, setActivities] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState("");

  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadProfile = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/profile");
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load your profile");
      if (mounted.current) setProfile((body.profile ?? null) as ProfileDto | null);
    } catch (err) {
      if (mounted.current) setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      if (mounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const targetRole = profile?.preferredRoles[0] ?? null;
  const gapMonths = profile?.employmentGapMonths ?? null;

  // Variants rebuild live from the user's own inputs — no AI, no invented facts.
  const variants = useMemo(
    () =>
      buildGapVariants({
        gapMonths,
        activities,
        learnedSkills: skills,
        targetRole,
        currentStep,
      }),
    [gapMonths, activities, skills, targetRole, currentStep]
  );

  // gapQuestions() marks the whole gap family; the employment-gap prompts are
  // the "gap" category trio (it also flags the salary-negotiation probe).
  const practicePrompts = useMemo(
    () => gapQuestions().filter((question) => question.category === "gap"),
    []
  );

  const saveVariant = async (variant: GapAnswerVariant) => {
    setSavingId(variant.id);
    setSaveError(null);
    try {
      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deck: "Employment Gap",
          front: `Explain your employment gap — ${variant.label}`,
          back: variant.text,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not save to the Answer Bank");
      if (mounted.current) setSavedIds((prev) => ({ ...prev, [variant.id]: true }));
    } catch (err) {
      if (mounted.current) setSaveError(err instanceof Error ? err.message : String(err));
    } finally {
      if (mounted.current) setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Honesty banner — the core requirement of spec §18 */}
      <Alert variant="warning">
        <div className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold">Honesty first — always.</p>
            <p className="mt-1">
              Never lie about dates, invent freelance work, or claim experience you do not have —
              employers verify. These templates only organize the truth. Replace every
              [PLACEHOLDER] with real information, or leave the sentence out.
            </p>
          </div>
        </div>
      </Alert>

      {loadError && (
        <Alert variant="destructive">
          <p className="font-medium">Could not load your profile.</p>
          <p className="mt-1 text-sm">{loadError}</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => void loadProfile()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </Alert>
      )}

      {/* Facts panel */}
      <Card>
        <CardHeader>
          <CardTitle>What actually happened?</CardTitle>
          <CardDescription>
            Answer with real facts only. Every variant below is assembled from these answers —
            nothing is generated or guessed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <div className="space-y-2" aria-busy="true">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="secondary">Gap length on record</Badge>
                <span>
                  {gapMonths !== null
                    ? `About ${gapMonths} month${gapMonths === 1 ? "" : "s"} (from My Profile)`
                    : "Not set in My Profile — answers will say “this period” until you add it."}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant="secondary">Target role</Badge>
                <span>
                  {targetRole
                    ? targetRole
                    : "No preferred role in My Profile — answers will say “an IT role”."}
                </span>
              </div>
            </>
          )}

          <Separator />

          <ChipInput
            id="gap-activities"
            label="What did you actually do during the gap?"
            hint="Press Enter to add each real activity. Only list what is true — study, projects, family or health responsibilities, job search."
            placeholder="e.g. self-studied web development"
            chips={activities}
            onAdd={(value) => setActivities((prev) => [...prev, value])}
            onRemove={(index) => setActivities((prev) => prev.filter((_, i) => i !== index))}
          />

          <ChipInput
            id="gap-skills"
            label="Skills you practiced"
            hint="Only skills you genuinely practiced or refreshed during the gap."
            placeholder="e.g. JavaScript"
            chips={skills}
            onAdd={(value) => setSkills((prev) => [...prev, value])}
            onRemove={(index) => setSkills((prev) => prev.filter((_, i) => i !== index))}
          />

          <div className="space-y-1.5">
            <Label htmlFor="gap-current-step">What are you doing right now?</Label>
            <Input
              id="gap-current-step"
              value={currentStep}
              onChange={(e) => setCurrentStep(e.target.value)}
              placeholder="e.g. completing a portfolio project and applying daily"
            />
            <p className="text-xs text-muted-foreground">
              Written exactly as you would say it to a recruiter.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Generated truth-preserving variants */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Your answer variants</h2>
          <Badge variant="secondary">{variants.length}</Badge>
          <p className="hidden text-sm text-muted-foreground sm:block">
            Rebuilt live from your answers above.
          </p>
        </div>

        {saveError && <Alert variant="destructive">{saveError}</Alert>}

        <div className="grid gap-4 lg:grid-cols-2">
          {variants.map((variant) => (
            <Card key={variant.id} className="flex flex-col">
              <CardHeader>
                <CardTitle className="text-base">{variant.label}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <div className="rounded-md border bg-secondary/30 p-3">
                  <HighlightedText text={variant.text} />
                </div>

                {variant.missingEvidence.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                      <p className="text-sm font-medium">
                        Add this real information — never invent it
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {variant.missingEvidence.map((item) => (
                        <Badge key={item} variant="warning" className="font-normal">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-auto space-y-1.5">
                  {savedIds[variant.id] ? (
                    <p className="flex items-center gap-1.5 text-sm text-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Saved to your Answer Bank (deck: Employment Gap)
                    </p>
                  ) : null}
                  <Button
                    variant="outline"
                    onClick={() => void saveVariant(variant)}
                    disabled={savingId === variant.id}
                  >
                    {savingId === variant.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save to Answer Bank
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Practice prompts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Practice prompts</h2>
          <Badge variant="secondary">{practicePrompts.length}</Badge>
          <p className="hidden text-sm text-muted-foreground sm:block">
            The gap-related interview questions — practice out loud until the truth is easy to say.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {practicePrompts.map((question) => (
            <Card key={question.id}>
              <CardHeader>
                <CardTitle className="text-base leading-snug">{question.questionText}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Why interviewers ask
                  </p>
                  <p className="mt-1 text-sm">{question.whyAsked}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Answer structure
                  </p>
                  <p className="mt-1 text-sm">{question.answerStructure}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Common mistakes
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {question.commonMistakes.map((mistake) => (
                      <li key={mistake}>{mistake}</li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
        This module is fully offline: variants are generated deterministically from your own words,
        never from AI.
      </p>
    </div>
  );
}

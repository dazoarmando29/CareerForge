"use client";

/**
 * Technical Skills Assessment Center (PROJECT_SPEC §13).
 *
 * Catalog → take → result flow over the built-in objective question banks.
 * Grading is deterministic (no AI): the client only ever receives prompts and
 * options while taking an assessment; correct answers and explanations appear
 * exclusively in the post-submission result. Wrong answers feed a personalized
 * revision bank that can be exported to the Answer Bank as flashcards.
 * Everything works offline.
 */
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Send,
  Target,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, Separator, Skeleton } from "@/components/ui/misc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives";
import { TRACK_LABELS, type AttemptResult, type Track } from "@/types/assessment";
import { cn, formatDateTime } from "@/lib/utils";

// ---------------------------------------------------------------------------
// API payload mirrors (see src/app/api/assessments/route.ts — no answer keys)
// ---------------------------------------------------------------------------

interface CatalogEntry {
  track: Track;
  title: string;
  description: string;
  questionCount: number;
  topics: string[];
  difficulties: { beginner: number; intermediate: number; advanced: number };
}

interface PublicQuestion {
  id: string;
  type: "mcq" | "scenario";
  topic: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  prompt: string;
  options: string[];
}

interface RevisionItem {
  topic: string;
  prompt: string;
  correctAnswer: string;
  explanation: string;
}

interface AttemptRecord {
  id: number;
  track: Track;
  score: number;
  maxScore: number;
  completedAt: number | null;
  revisionItems: RevisionItem[];
}

interface RevisionEntry {
  key: string;
  misses: number;
  item: RevisionItem;
}

interface RevisionGroup {
  topic: string;
  misses: number;
  entries: RevisionEntry[];
}

// ---------------------------------------------------------------------------
// Presentation helpers
// ---------------------------------------------------------------------------

function scoreTone(score: number): string {
  return score >= 80 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive";
}

function scoreBadgeVariant(score: number): "success" | "warning" | "destructive" {
  return score >= 80 ? "success" : score >= 50 ? "warning" : "destructive";
}

function scoreBarColor(score: number): string {
  return score >= 80 ? "bg-success" : score >= 50 ? "bg-warning" : "bg-destructive";
}

function alertVariant(score: number): "success" | "warning" | "destructive" {
  return score >= 80 ? "success" : score >= 50 ? "warning" : "destructive";
}

const DIFFICULTY_BADGE: Record<PublicQuestion["difficulty"], "success" | "warning" | "destructive"> = {
  beginner: "success",
  intermediate: "warning",
  advanced: "destructive",
};

function trackLabel(track: Track | string): string {
  return TRACK_LABELS[track as Track] ?? String(track);
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// ---------------------------------------------------------------------------
// Loading / empty states
// ---------------------------------------------------------------------------

function CatalogSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="flex flex-col">
          <CardHeader>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-8 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function TakeSkeleton() {
  return (
    <div className="space-y-4">
      {[0, 1].map((i) => (
        <Card key={i}>
          <CardContent className="space-y-3 p-5">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function AssessmentsView() {
  // Catalog + history
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<AttemptRecord[] | null>(null);
  const [attemptsError, setAttemptsError] = useState<string | null>(null);

  // Take flow
  const [phase, setPhase] = useState<"catalog" | "taking" | "result">("catalog");
  const [activeTrack, setActiveTrack] = useState<Track | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[] | null>(null);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [result, setResult] = useState<AttemptResult | null>(null);

  // Revision bank → Answer Bank
  const [sentKeys, setSentKeys] = useState<Set<string>>(() => new Set());
  const [sendingKey, setSendingKey] = useState<string | null>(null);
  const [flashcardError, setFlashcardError] = useState<string | null>(null);

  // History delete
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadCatalog = useCallback(() => {
    setCatalogError(null);
    setCatalog(null);
    fetch("/api/assessments")
      .then(async (res) => {
        const body: unknown = await res.json();
        if (!res.ok) throw new Error((body as { error?: string }).error ?? "Failed to load assessments");
        return body;
      })
      .then((body) => {
        if (!Array.isArray(body)) throw new Error("Unexpected catalog response");
        setCatalog(body as CatalogEntry[]);
      })
      .catch((err) => setCatalogError(errorMessage(err)));
  }, []);

  const loadAttempts = useCallback(() => {
    setAttemptsError(null);
    fetch("/api/assessments/attempts")
      .then(async (res) => {
        const body: unknown = await res.json();
        if (!res.ok) throw new Error((body as { error?: string }).error ?? "Failed to load attempts");
        return body as { attempts?: AttemptRecord[] };
      })
      .then((body) => setAttempts(body.attempts ?? []))
      .catch((err) => setAttemptsError(errorMessage(err)));
  }, []);

  useEffect(() => {
    loadCatalog();
    loadAttempts();
  }, [loadCatalog, loadAttempts]);

  const start = useCallback(async (track: Track) => {
    setActiveTrack(track);
    setPhase("taking");
    setQuestions(null);
    setQuestionsError(null);
    setAnswers({});
    setSubmitError(null);
    setConfirmSubmit(false);
    try {
      const res = await fetch(`/api/assessments?track=${encodeURIComponent(track)}`);
      const body: unknown = await res.json();
      if (!res.ok) throw new Error((body as { error?: string }).error ?? "Failed to load questions");
      if (!Array.isArray(body)) throw new Error("Unexpected question response");
      setQuestions(body as PublicQuestion[]);
    } catch (err) {
      setQuestionsError(errorMessage(err));
    }
  }, []);

  const backToCatalog = useCallback(() => {
    setPhase("catalog");
    setActiveTrack(null);
    setQuestions(null);
    setResult(null);
    setQuestionsError(null);
    setSubmitError(null);
    setConfirmSubmit(false);
  }, []);

  const selectAnswer = useCallback((questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }, []);

  const submit = useCallback(async () => {
    if (!activeTrack || !questions) return;
    setConfirmSubmit(false);
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload: Record<string, number | null> = Object.fromEntries(
        questions.map((question) => [question.id, answers[question.id] ?? null])
      );
      const res = await fetch("/api/assessments/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: activeTrack, answers: payload }),
      });
      const body: unknown = await res.json();
      if (!res.ok) throw new Error((body as { error?: string }).error ?? "Submission failed");
      setResult((body as { result: AttemptResult }).result);
      setPhase("result");
      loadAttempts();
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }, [activeTrack, questions, answers, loadAttempts]);

  const answeredCount = questions ? questions.filter((q) => answers[q.id] !== undefined).length : 0;
  const unansweredCount = questions ? questions.length - answeredCount : 0;

  const onSubmitForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!questions) return;
    if (unansweredCount > 0) {
      setConfirmSubmit(true);
    } else {
      void submit();
    }
  };

  // Revision bank: dedupe by topic+prompt across every attempt's revisionItems,
  // grouped by topic, most-missed topics first (spec §13: wrong answers →
  // personalized revision bank).
  const revisionGroups = useMemo<RevisionGroup[]>(() => {
    const byKey = new Map<string, RevisionEntry>();
    for (const attempt of attempts ?? []) {
      for (const item of attempt.revisionItems) {
        const key = `${item.topic}::${item.prompt}`;
        const existing = byKey.get(key);
        if (existing) {
          existing.misses += 1;
        } else {
          byKey.set(key, { key, misses: 1, item });
        }
      }
    }
    const byTopic = new Map<string, RevisionGroup>();
    for (const entry of byKey.values()) {
      const group = byTopic.get(entry.item.topic) ?? { topic: entry.item.topic, misses: 0, entries: [] };
      group.misses += entry.misses;
      group.entries.push(entry);
      byTopic.set(entry.item.topic, group);
    }
    for (const group of byTopic.values()) {
      group.entries.sort((a, b) => b.misses - a.misses);
    }
    return [...byTopic.values()].sort((a, b) => b.misses - a.misses);
  }, [attempts]);

  const sendToAnswerBank = useCallback(async (entry: RevisionEntry) => {
    setSendingKey(entry.key);
    setFlashcardError(null);
    try {
      const res = await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deck: "Revision Bank",
          front: entry.item.prompt,
          back: `${entry.item.correctAnswer}\n\n${entry.item.explanation}`,
        }),
      });
      const body: unknown = await res.json();
      if (!res.ok) throw new Error((body as { error?: string }).error ?? "Failed to save flashcard");
      setSentKeys((prev) => {
        const next = new Set(prev);
        next.add(entry.key);
        return next;
      });
    } catch (err) {
      setFlashcardError(errorMessage(err));
    } finally {
      setSendingKey(null);
    }
  }, []);

  const deleteAttempt = useCallback(async (id: number) => {
    setDeletingId(id);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/assessments/attempts?id=${id}`, { method: "DELETE" });
      const body: unknown = await res.json();
      if (!res.ok) throw new Error((body as { error?: string }).error ?? "Failed to delete attempt");
      setAttempts((prev) => (prev ? prev.filter((attempt) => attempt.id !== id) : prev));
      setConfirmDeleteId(null);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Take flow
  // -------------------------------------------------------------------------
  if (phase === "taking" && activeTrack) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">{trackLabel(activeTrack)}</h3>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {questions
                ? `${answeredCount} of ${questions.length} answered`
                : "Loading questions…"}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={backToCatalog} disabled={submitting}>
            <ArrowLeft className="h-4 w-4" /> Back to catalog
          </Button>
        </div>

        {questionsError && (
          <Alert variant="destructive">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{questionsError}</span>
              <Button variant="outline" size="sm" onClick={() => void start(activeTrack)}>
                <RefreshCw className="h-4 w-4" /> Retry
              </Button>
            </div>
          </Alert>
        )}

        {!questions && !questionsError && <TakeSkeleton />}

        {questions && (
          <>
            <Progress
              value={questions.length > 0 ? (answeredCount / questions.length) * 100 : 0}
              className="h-2"
              aria-label="Answered progress"
            />

            <form onSubmit={onSubmitForm} aria-label="Assessment questions" className="space-y-4">
              {questions.map((question, index) => (
                <Card key={question.id}>
                  <CardContent className="p-5">
                    <fieldset>
                      <legend className="w-full">
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">
                            Question {index + 1} of {questions.length}
                          </Badge>
                          <Badge variant="outline">{question.topic}</Badge>
                          <Badge variant={DIFFICULTY_BADGE[question.difficulty]}>{question.difficulty}</Badge>
                          {question.type === "scenario" && <Badge variant="info">scenario</Badge>}
                        </span>
                        <span className="mt-2 block text-sm font-medium">{question.prompt}</span>
                      </legend>
                      <div className="mt-3 space-y-2">
                        {question.options.map((option, optionIndex) => {
                          const selected = answers[question.id] === optionIndex;
                          return (
                            <label
                              key={optionIndex}
                              className={cn(
                                "flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm transition-colors",
                                selected
                                  ? "border-primary bg-primary/5"
                                  : "border-input hover:bg-accent hover:text-accent-foreground"
                              )}
                            >
                              <input
                                type="radio"
                                name={question.id}
                                value={optionIndex}
                                checked={selected}
                                onChange={() => selectAnswer(question.id, optionIndex)}
                                className="peer sr-only"
                              />
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2",
                                  selected ? "border-primary" : "border-input"
                                )}
                              >
                                <span
                                  className={cn(
                                    "h-2 w-2 rounded-full transition-colors",
                                    selected ? "bg-primary" : "bg-transparent"
                                  )}
                                />
                              </span>
                              <span>{option}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  </CardContent>
                </Card>
              ))}

              {submitError && <Alert variant="destructive">{submitError}</Alert>}

              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <p className="text-sm text-muted-foreground">
                    {unansweredCount > 0
                      ? `${unansweredCount} question${unansweredCount === 1 ? "" : "s"} still unanswered — you can review your choices above before submitting.`
                      : "All questions answered — review your choices above, then submit."}
                  </p>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ClipboardCheck className="h-4 w-4" />
                    )}
                    {submitting ? "Grading…" : "Submit assessment"}
                  </Button>
                </CardContent>
              </Card>
            </form>

            <Dialog open={confirmSubmit} onOpenChange={setConfirmSubmit}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Submit with unanswered questions?</DialogTitle>
                  <DialogDescription>
                    {unansweredCount} question{unansweredCount === 1 ? "" : "s"} unanswered — submit
                    anyway? Unanswered questions are graded as incorrect and feed your revision bank.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setConfirmSubmit(false)} disabled={submitting}>
                    Keep reviewing
                  </Button>
                  <Button onClick={() => void submit()} disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Submit anyway
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Result view
  // -------------------------------------------------------------------------
  if (phase === "result" && result && activeTrack) {
    const questionById = new Map((questions ?? []).map((question) => [question.id, question]));
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">{trackLabel(activeTrack)} — Results</h3>
            <p className="text-sm text-muted-foreground">
              Graded deterministically against the official answer key.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void start(activeTrack)}>
              <RefreshCw className="h-4 w-4" /> Retake
            </Button>
            <Button variant="secondary" size="sm" onClick={backToCatalog}>
              <ArrowLeft className="h-4 w-4" /> Back to catalog
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-center gap-6 p-5">
            <div>
              <div className={cn("text-5xl font-bold tabular-nums", scoreTone(result.score))}>
                {result.score}%
              </div>
              <div className="text-sm text-muted-foreground">
                {result.correctCount} of {result.totalQuestions} correct
              </div>
            </div>
            <Separator orientation="vertical" className="hidden h-16 sm:block" />
            <div className="min-w-[240px] flex-1">
              <Alert variant={alertVariant(result.score)}>{result.guidance}</Alert>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Topic breakdown</CardTitle>
            <CardDescription>Per-topic scores to aim your revision.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.topicScores.map((topicScore) => (
              <div key={topicScore.topic}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-muted-foreground">{topicScore.topic}</span>
                  <span className={cn("tabular-nums font-medium", scoreTone(topicScore.score))}>
                    {topicScore.correct}/{topicScore.total} · {topicScore.score}%
                  </span>
                </div>
                <Progress
                  value={topicScore.score}
                  className="mt-1 h-1.5"
                  indicatorClassName={scoreBarColor(topicScore.score)}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Question review</CardTitle>
            <CardDescription>
              Your answer vs the correct answer, with the official explanation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {result.graded.map((graded, index) => {
              const question = questionById.get(graded.questionId);
              const yourAnswer =
                graded.selectedIndex !== null && question
                  ? (question.options[graded.selectedIndex] ?? null)
                  : null;
              const correctAnswer = question ? (question.options[graded.correctIndex] ?? null) : null;
              return (
                <div
                  key={graded.questionId}
                  className={cn(
                    "rounded-md border p-4",
                    graded.correct ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">Question {index + 1}</Badge>
                        <Badge variant="outline">{graded.topic}</Badge>
                      </span>
                      <p className="mt-2 text-sm font-medium">{graded.prompt}</p>
                    </div>
                    <Badge variant={graded.correct ? "success" : "destructive"}>
                      {graded.correct ? (
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                      ) : (
                        <XCircle className="mr-1 h-3 w-3" />
                      )}
                      {graded.correct ? "Correct" : "Incorrect"}
                    </Badge>
                  </div>

                  <dl className="mt-3 space-y-1.5 text-sm">
                    <div className="flex flex-wrap gap-x-2">
                      <dt className="shrink-0 text-muted-foreground">Your answer:</dt>
                      <dd className={graded.correct ? "text-success" : "text-destructive"}>
                        {yourAnswer ?? "No answer"}
                      </dd>
                    </div>
                    {!graded.correct && (
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="shrink-0 text-muted-foreground">Correct answer:</dt>
                        <dd className="text-success">{correctAnswer ?? "—"}</dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-3 rounded-md border bg-card p-3 text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Why: </span>
                    {graded.explanation}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Catalog + revision bank + history
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      <section aria-labelledby="assessment-catalog-heading" className="space-y-3">
        <div>
          <h3 id="assessment-catalog-heading" className="text-base font-semibold">
            Assessment catalog
          </h3>
          <p className="text-sm text-muted-foreground">
            Objective, auto-graded quizzes. Correct answers and explanations appear only after you
            submit.
          </p>
        </div>

        {catalogError && (
          <Alert variant="destructive">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{catalogError}</span>
              <Button variant="outline" size="sm" onClick={loadCatalog}>
                <RefreshCw className="h-4 w-4" /> Retry
              </Button>
            </div>
          </Alert>
        )}

        {!catalog && !catalogError && <CatalogSkeleton />}

        {catalog && catalog.length === 0 && (
          <Card>
            <CardContent className="p-5 text-sm text-muted-foreground">
              No assessments available yet.
            </CardContent>
          </Card>
        )}

        {catalog && catalog.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {catalog.map((entry) => (
              <Card key={entry.track} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{entry.title}</CardTitle>
                    <Badge variant="secondary">{entry.questionCount} questions</Badge>
                  </div>
                  <CardDescription>{entry.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {entry.topics.map((topic) => (
                      <Badge key={topic} variant="outline">
                        {topic}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="success">beginner · {entry.difficulties.beginner}</Badge>
                    <Badge variant="warning">intermediate · {entry.difficulties.intermediate}</Badge>
                    <Badge variant="destructive">advanced · {entry.difficulties.advanced}</Badge>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button className="w-full" onClick={() => void start(entry.track)}>
                    <ClipboardCheck className="h-4 w-4" /> Start assessment
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            <CardTitle id="revision-bank-heading">Revision bank</CardTitle>
          </div>
          <CardDescription>
            Questions you missed on past attempts, grouped by topic with the most-missed topics
            first. Send any item to your Answer Bank as a flashcard.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {attemptsError && (
            <Alert variant="destructive">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{attemptsError}</span>
                <Button variant="outline" size="sm" onClick={loadAttempts}>
                  <RefreshCw className="h-4 w-4" /> Retry
                </Button>
              </div>
            </Alert>
          )}

          {attempts === null && !attemptsError && <ListSkeleton />}

          {attempts !== null && revisionGroups.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No missed questions yet — complete an assessment and your wrong answers will collect
              here for review.
            </p>
          )}

          {revisionGroups.map((group) => (
            <div key={group.topic} className="space-y-2">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold">{group.topic}</h4>
                <Badge variant="warning">
                  {group.misses} miss{group.misses === 1 ? "" : "es"}
                </Badge>
              </div>
              {group.entries.map((entry) => (
                <div key={entry.key} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium">{entry.item.prompt}</p>
                    {entry.misses > 1 && <Badge variant="outline">missed {entry.misses}×</Badge>}
                  </div>
                  <p className="mt-2 text-sm">
                    <span className="text-muted-foreground">Correct answer: </span>
                    <span className="text-success">{entry.item.correctAnswer}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{entry.item.explanation}</p>
                  <div className="mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void sendToAnswerBank(entry)}
                      disabled={sentKeys.has(entry.key) || sendingKey === entry.key}
                    >
                      {sentKeys.has(entry.key) ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-success" /> Sent to Answer Bank
                        </>
                      ) : sendingKey === entry.key ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" /> Send to Answer Bank
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
              <Separator className="mt-4" />
            </div>
          ))}

          {flashcardError && <Alert variant="destructive">{flashcardError}</Alert>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-muted-foreground" />
            <CardTitle id="attempt-history-heading">Attempt history</CardTitle>
          </div>
          <CardDescription>Every graded attempt, newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {deleteError && (
            <Alert variant="destructive" className="mb-3">
              {deleteError}
            </Alert>
          )}

          {attempts === null && !attemptsError && <ListSkeleton />}

          {attempts !== null && attempts.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No attempts yet — start an assessment above and your scores will appear here.
            </p>
          )}

          {attempts !== null && attempts.length > 0 && (
            <ul className="divide-y">
              {attempts.map((attempt) => {
                const pct =
                  attempt.maxScore > 0 ? Math.round((attempt.score / attempt.maxScore) * 100) : 0;
                return (
                  <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="text-sm font-medium">{trackLabel(attempt.track)}</div>
                      <div className="text-xs text-muted-foreground">
                        {formatDateTime(attempt.completedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={scoreBadgeVariant(pct)}>
                        {attempt.score}/{attempt.maxScore} · {pct}%
                      </Badge>
                      {confirmDeleteId === attempt.id ? (
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void deleteAttempt(attempt.id)}
                            disabled={deletingId === attempt.id}
                          >
                            {deletingId === attempt.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                            Delete
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === attempt.id}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDeleteId(attempt.id)}
                          aria-label={`Delete attempt from ${formatDateTime(attempt.completedAt)}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

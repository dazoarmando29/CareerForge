"use client";

/**
 * Mock interview simulator (PROJECT_SPEC §12): one question at a time, the
 * ideal answer is never shown before the user attempts one, follow-up probes
 * challenge vague answers, and a detailed content-based assessment closes the
 * session. Text mode; voice support is planned for Phase 5.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  Trash2,
  TrendingUp,
  Volume2,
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
import {
  INTERVIEW_TYPES,
  INTERVIEW_TYPE_LABELS,
  type BankQuestion,
  type FeedbackScores,
  type InterviewType,
} from "@/types/interview";
import {
  speak,
  speechSupport,
  startDictation,
  stopSpeaking,
  type SpeechSupport,
} from "@/lib/interview/speech";
import type { HistorySummary, TrendDirection, TrendPoint } from "@/lib/interview/history";

interface SessionQuestion {
  id: number;
  questionText: string;
  category: string;
  source: string;
  whyAsked: string | null;
  evaluating: string | null;
  answerStructure: string | null;
  orderIndex: number;
}

interface AnswerFeedbackView {
  scores: FeedbackScores;
  strengths: string[];
  improvements: string[];
  followUp: string | null;
}

interface SessionReport {
  overallScore: number;
  scores: FeedbackScores;
  strongest: string[];
  weakest: string[];
  studyTopics: string[];
  priorityPractice: string[];
  disclaimer: string;
  answers: Array<AnswerFeedbackView & { questionText: string; userAnswer: string }>;
}

/** One saved question/your-answer pair from a stored transcript. */
interface TranscriptPair {
  questionText: string;
  userAnswer: string;
}

/** A stored (past) session being reviewed: report (if scored) + transcript. */
interface PastSessionReport {
  sessionId: number;
  interviewType: string;
  difficulty: string;
  status: string;
  startedAt: number;
  report: SessionReport | null;
  transcript: TranscriptPair[];
}

/** Shape of GET /api/interviews/stats. */
interface HistoryStats {
  trend: TrendPoint[];
  summary: HistorySummary;
}

const SCORE_LABELS: Array<{ key: keyof FeedbackScores; label: string }> = [
  { key: "relevance", label: "Relevance" },
  { key: "clarity", label: "Clarity" },
  { key: "grammar", label: "Grammar" },
  { key: "professionalism", label: "Professionalism" },
  { key: "structure", label: "Structure (STAR)" },
  { key: "specificity", label: "Specificity" },
  { key: "communication", label: "Communication" },
];

function scoreTone(score: number): string {
  return score >= 75 ? "text-success" : score >= 50 ? "text-warning" : "text-destructive";
}

function ScoreBars({ scores, compact = false }: { scores: FeedbackScores; compact?: boolean }) {
  return (
    <dl className={compact ? "space-y-1.5" : "space-y-2"}>
      {SCORE_LABELS.map(({ key, label }) => (
        <div key={key}>
          <div className="flex items-baseline justify-between text-xs">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={`tabular-nums font-medium ${scoreTone(scores[key])}`}>{scores[key]}/100</dd>
          </div>
          <Progress value={scores[key]} className="mt-1 h-1.5" />
        </div>
      ))}
    </dl>
  );
}

// -----------------------------------------------------------------------------
// History / stored-report helpers (defensive parsing — never trust stored JSON)
// -----------------------------------------------------------------------------

/** Same disclaimer the deterministic scorer writes into every stored report. */
const CONTENT_SCORING_DISCLAIMER =
  "Scores are transparent content heuristics, not a hiring verdict and not an assessment of personality, intelligence, or voice.";

const TREND_LABELS: Record<TrendDirection, string> = {
  improving: "improving",
  declining: "declining",
  flat: "flat",
  "insufficient-data": "not enough data yet",
};

function toFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function normalizeScores(value: unknown): FeedbackScores {
  const raw = (value ?? {}) as Record<string, unknown>;
  // Stored reports always carry all seven keys (written by the complete route);
  // the 0 fallback only guards against corrupt data and is labeled as such.
  const pick = (key: keyof FeedbackScores): number => toFiniteNumber(raw[key]) ?? 0;
  return {
    relevance: pick("relevance"),
    clarity: pick("clarity"),
    grammar: pick("grammar"),
    professionalism: pick("professionalism"),
    structure: pick("structure"),
    specificity: pick("specificity"),
    communication: pick("communication"),
  };
}

function parseHistoryStats(body: unknown): HistoryStats | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as { trend?: unknown; summary?: unknown };
  const trendRaw = Array.isArray(raw.trend) ? raw.trend : null;
  const summaryRaw =
    raw.summary && typeof raw.summary === "object" ? (raw.summary as Record<string, unknown>) : null;
  if (!trendRaw || !summaryRaw) return null;
  const trend: TrendPoint[] = trendRaw.map((point) => {
    const p = (point ?? {}) as Record<string, unknown>;
    return {
      id: toFiniteNumber(p.id) ?? 0,
      startedAt: toFiniteNumber(p.startedAt) ?? 0,
      overallScore: toFiniteNumber(p.overallScore),
      delta: toFiniteNumber(p.delta),
    };
  });
  const direction = summaryRaw.trendDirection;
  const trendDirection: TrendDirection =
    direction === "improving" || direction === "declining" || direction === "flat"
      ? direction
      : "insufficient-data";
  return {
    trend,
    summary: {
      count: toFiniteNumber(summaryRaw.count) ?? 0,
      scoredCount: toFiniteNumber(summaryRaw.scoredCount) ?? 0,
      average: toFiniteNumber(summaryRaw.average),
      best: toFiniteNumber(summaryRaw.best),
      worst: toFiniteNumber(summaryRaw.worst),
      trendDirection,
    },
  };
}

function formatDelta(delta: number | null): string {
  if (delta === null) return "—";
  return delta > 0 ? `+${delta}` : String(delta);
}

function barTone(score: number): string {
  return score >= 75 ? "bg-success" : score >= 50 ? "bg-warning" : "bg-destructive";
}

/**
 * Report rendering shared by the live end-of-interview report and stored
 * (past) reports loaded from GET /api/interviews/[id]. The per-answer review
 * card is shown only when per-answer feedback exists (live reports); stored
 * reports show their transcript separately.
 */
function ReportView({ report }: { report: SessionReport }) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
            Interview report
          </CardTitle>
          <CardDescription>{report.disclaimer}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <p className={`text-4xl font-bold tabular-nums ${scoreTone(report.overallScore)}`}>
              {report.overallScore}
            </p>
            <ScoreBars scores={report.scores} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="section-title mb-1.5">Strongest answers</p>
              <ul className="space-y-1 text-sm">
                {report.strongest.map((s, i) => (
                  <li key={i} className="rounded border bg-background p-2">
                    {s}
                  </li>
                ))}
                {report.strongest.length === 0 && <li className="text-muted-foreground">None yet — keep practicing.</li>}
              </ul>
            </div>
            <div>
              <p className="section-title mb-1.5">Weakest answers — practice these again</p>
              <ul className="space-y-1 text-sm">
                {report.weakest.map((s, i) => (
                  <li key={i} className="rounded border bg-background p-2">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {report.studyTopics.length > 0 && (
            <div>
              <p className="section-title mb-1.5">Topics to study</p>
              <div className="flex flex-wrap gap-1.5">
                {report.studyTopics.map((t) => (
                  <Badge key={t} variant="warning">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {report.answers.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Answer-by-answer review</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.answers.map((a, i) => (
              <details key={i} className="rounded-md border bg-background p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  {i + 1}. {a.questionText}
                </summary>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-muted-foreground">Your answer</p>
                    <p className="mt-1 whitespace-pre-wrap text-xs">{a.userAnswer}</p>
                    {a.strengths.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {a.strengths.map((s, si) => (
                          <li key={si} className="flex items-start gap-1.5 text-xs text-success">
                            <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /> {s}
                          </li>
                        ))}
                      </ul>
                    )}
                    {a.improvements.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {a.improvements.map((s, si) => (
                          <li key={si} className="flex items-start gap-1.5 text-xs text-warning">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /> {s}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <ScoreBars scores={a.scores} compact />
                </div>
              </details>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}

export function MockInterviewView({ practiceQuestion }: { practiceQuestion?: BankQuestion | null } = {}) {
  const [phase, setPhase] = useState<"setup" | "active" | "report" | "past-report">("setup");
  const [interviewType, setInterviewType] = useState<InterviewType>("hr");
  const [difficulty, setDifficulty] = useState<"coaching" | "standard" | "strict">("standard");
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [questions, setQuestions] = useState<SessionQuestion[]>([]);
  const [answeredIds, setAnsweredIds] = useState<Set<number>>(new Set());
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answerText, setAnswerText] = useState("");
  const [lastFeedback, setLastFeedback] = useState<AnswerFeedbackView | null>(null);
  const [report, setReport] = useState<SessionReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [pastSessions, setPastSessions] = useState<Array<{ id: number; interviewType: string; difficulty: string; status: string; startedAt: number }>>([]);
  const [viewedSession, setViewedSession] = useState<PastSessionReport | null>(null);
  const [history, setHistory] = useState<HistoryStats | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Voice (Phase 5): browser speech APIs only — audio is never recorded or stored.
  const [speech, setSpeech] = useState<SpeechSupport>({ dictation: false, tts: false });
  const [listening, setListening] = useState(false);
  const stopDictationRef = useRef<(() => void) | null>(null);
  const stopSpeakingRef = useRef<(() => void) | null>(null);

  const loadSessions = useCallback(() => {
    fetch("/api/interviews")
      .then((r) => r.json())
      .then((body) => setPastSessions(body.sessions ?? []))
      .catch(() => undefined);
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch("/api/interviews/stats");
      const body = res.ok ? await res.json() : null;
      setHistory(parseHistoryStats(body));
    } catch {
      setHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
    loadHistory();
    setSpeech(speechSupport());
    return () => {
      stopDictationRef.current?.();
      stopSpeaking();
    };
  }, [loadSessions, loadHistory]);

  const toggleDictation = () => {
    if (listening) {
      stopDictationRef.current?.();
      stopDictationRef.current = null;
      setListening(false);
      return;
    }
    stopDictationRef.current = startDictation(
      (chunk) => setAnswerText((prev) => (prev ? `${prev} ${chunk.trim()}` : chunk.trim())),
      () => {
        setListening(false);
        stopDictationRef.current = null;
      }
    );
    setListening(true);
  };

  const readQuestionAloud = (text: string) => {
    stopSpeakingRef.current?.();
    stopSpeakingRef.current = speak(text);
  };

  // Answer timer
  useEffect(() => {
    if (phase === "active" && !lastFeedback) {
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
    return undefined;
  }, [phase, lastFeedback, currentIdx]);

  const refreshQuestions = useCallback(async (sid: number) => {
    const res = await fetch(`/api/interviews/${sid}`);
    const body = await res.json();
    if (res.ok) {
      setQuestions(body.questions ?? []);
      setAnsweredIds(new Set((body.answers ?? []).map((a: { questionId: number }) => a.questionId)));
    }
  }, []);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interviewType,
          difficulty,
          ...(practiceQuestion ? { customQuestion: practiceQuestion.questionText } : {}),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not start the interview");
      setSessionId(body.sessionId);
      await refreshQuestions(body.sessionId);
      setCurrentIdx(0);
      setAnswerText("");
      setLastFeedback(null);
      setElapsed(0);
      setPhase("active");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const submitAnswer = async () => {
    if (!sessionId || !questions[currentIdx] || !answerText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/interviews/${sessionId}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: questions[currentIdx].id,
          answer: answerText.trim(),
          durationSec: elapsed,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not save your answer");
      setAnsweredIds((s) => new Set(s).add(questions[currentIdx].id));
      setLastFeedback(body.feedback ?? null);
      if (body.feedback == null) {
        // Strict mode: no feedback now; move on silently.
      }
      await refreshQuestions(sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const nextQuestion = () => {
    setLastFeedback(null);
    setAnswerText("");
    setElapsed(0);
    const nextUnanswered = questions.findIndex((q, i) => i > currentIdx && !answeredIds.has(q.id));
    setCurrentIdx(nextUnanswered === -1 ? Math.min(currentIdx + 1, questions.length - 1) : nextUnanswered);
  };

  const finish = async () => {
    if (!sessionId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/interviews/${sessionId}/complete`, { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not build the report");
      setReport(body.feedback as SessionReport);
      setPhase("report");
      loadSessions();
      loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const deleteSession = async (id: number) => {
    await fetch(`/api/interviews/${id}`, { method: "DELETE" }).catch(() => undefined);
    loadSessions();
    loadHistory();
    if (sessionId === id) {
      setPhase("setup");
      setReport(null);
    }
  };

  /** Load a stored report + transcript from GET /api/interviews/[id] (no route change). */
  const openPastReport = async (id: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/interviews/${id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load the report");
      const session = (body.session ?? {}) as Record<string, unknown>;
      const stored = (body.feedback ?? null) as Record<string, unknown> | null;

      const answerByQuestion = new Map<number, string>();
      for (const answer of Array.isArray(body.answers) ? body.answers : []) {
        const a = (answer ?? {}) as Record<string, unknown>;
        const questionId = toFiniteNumber(a.questionId);
        if (questionId !== null && typeof a.userAnswer === "string") {
          answerByQuestion.set(questionId, a.userAnswer);
        }
      }
      const transcript: TranscriptPair[] = (Array.isArray(body.questions) ? body.questions : []).map(
        (question: unknown) => {
          const q = (question ?? {}) as Record<string, unknown>;
          const questionId = toFiniteNumber(q.id);
          const saved = questionId !== null ? answerByQuestion.get(questionId) : undefined;
          return {
            questionText: typeof q.questionText === "string" ? q.questionText : "(question text missing)",
            userAnswer: saved ?? "No answer recorded.",
          };
        }
      );

      const overallScore = stored ? toFiniteNumber(stored.overallScore) : null;
      const report: SessionReport | null =
        stored && overallScore !== null
          ? {
              overallScore,
              scores: normalizeScores(stored.scores),
              strongest: toStringArray(stored.strongest),
              weakest: toStringArray(stored.weakest),
              studyTopics: toStringArray(stored.recommendations),
              priorityPractice: [],
              disclaimer: CONTENT_SCORING_DISCLAIMER,
              answers: [],
            }
          : null;

      setViewedSession({
        sessionId: id,
        interviewType: typeof session.interviewType === "string" ? session.interviewType : "unknown",
        difficulty: typeof session.difficulty === "string" ? session.difficulty : "unknown",
        status: typeof session.status === "string" ? session.status : "unknown",
        startedAt: toFiniteNumber(session.startedAt) ?? 0,
        report,
        transcript,
      });
      setPhase("past-report");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const closePastReport = () => {
    setViewedSession(null);
    setPhase("setup");
  };

  const deleteViewedSession = async () => {
    const id = viewedSession?.sessionId;
    setViewedSession(null);
    setPhase("setup");
    if (typeof id === "number") await deleteSession(id);
  };

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------
  if (phase === "setup") {
    return (
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Play className="h-4 w-4 text-primary" aria-hidden />
              Start a mock interview
            </CardTitle>
            <CardDescription>
              One question at a time, like the real thing. Text mode for now (voice interviews are planned for
              Phase 5). Transcripts are saved locally and can be deleted anytime.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Interview type</Label>
              <Select value={interviewType} onValueChange={(v) => setInterviewType(v as InterviewType)}>
                <SelectTrigger aria-label="Interview type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INTERVIEW_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {INTERVIEW_TYPE_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Difficulty mode</Label>
              <Select value={difficulty} onValueChange={(v) => setDifficulty(v as typeof difficulty)}>
                <SelectTrigger aria-label="Difficulty mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="coaching">Coaching — feedback after every answer</SelectItem>
                  <SelectItem value="standard">Standard — feedback + follow-up probing</SelectItem>
                  <SelectItem value="strict">Strict — feedback only at the end</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button onClick={start} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
                Begin interview
              </Button>
            </div>
          </CardContent>
        </Card>

        {pastSessions.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Past sessions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {pastSessions.slice(0, 8).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium">
                      {INTERVIEW_TYPE_LABELS[s.interviewType as InterviewType] ?? s.interviewType}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(s.startedAt).toLocaleString("en-PH")} · {s.difficulty} · {s.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {s.status === "completed" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openPastReport(s.id)}
                        disabled={busy}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden /> View report
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" aria-label="Delete session" onClick={() => deleteSession(s.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden />
              History
            </CardTitle>
            <CardDescription>
              Cross-session performance comparison — every saved score, oldest to newest.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {historyLoading && !history ? (
              <Skeleton className="h-28 w-full" />
            ) : !history || history.trend.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Complete a mock interview to start tracking your progress.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm">
                  {history.summary.count} interview{history.summary.count === 1 ? "" : "s"} · avg{" "}
                  {history.summary.average ?? "—"}/100 · trend:{" "}
                  <span className="font-medium">{TREND_LABELS[history.summary.trendDirection]}</span>
                  {history.summary.scoredCount < history.summary.count && (
                    <span className="text-muted-foreground"> ({history.summary.scoredCount} scored)</span>
                  )}
                </p>
                <div className="flex items-stretch gap-1.5">
                  {history.trend.map((point) => (
                    <div key={point.id} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                      <span className="text-[10px] tabular-nums text-muted-foreground">
                        {point.overallScore ?? "–"}
                      </span>
                      <div className="flex h-24 w-full items-end">
                        {point.overallScore !== null ? (
                          <div
                            className={`w-full rounded-t-sm ${barTone(point.overallScore)}`}
                            style={{ height: `${Math.max(4, Math.min(100, point.overallScore))}%` }}
                            title={`${point.overallScore}/100 · ${new Date(point.startedAt).toLocaleDateString("en-PH")}`}
                          />
                        ) : (
                          <div
                            className="h-1 w-full rounded-t-sm border border-dashed bg-secondary"
                            title="Not scored"
                          />
                        )}
                      </div>
                      <span className="w-full truncate text-center text-[9px] text-muted-foreground">
                        {new Date(point.startedAt).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}
                      </span>
                      {point.delta !== null && (
                        <Badge
                          variant={point.delta > 0 ? "ats" : point.delta < 0 ? "critical" : "optional"}
                          className="px-1.5 text-[9px]"
                        >
                          {formatDelta(point.delta)}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">Patterns are observations, not verdicts.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Report
  // -------------------------------------------------------------------------
  if (phase === "report" && report) {
    return (
      <div className="space-y-4">
        <ReportView report={report} />
        <Button variant="outline" onClick={() => setPhase("setup")}>
          Start another interview
        </Button>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Stored report + transcript for a past session (state-managed; no routes)
  // -------------------------------------------------------------------------
  if (phase === "past-report" && viewedSession) {
    return (
      <div className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={closePastReport}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
          <Button variant="ghost" size="sm" onClick={deleteViewedSession}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
          </Button>
        </div>
        <div>
          <p className="text-sm font-medium">
            {INTERVIEW_TYPE_LABELS[viewedSession.interviewType as InterviewType] ?? viewedSession.interviewType} ·{" "}
            {viewedSession.difficulty} · {viewedSession.status}
          </p>
          <p className="text-xs text-muted-foreground">
            Saved {new Date(viewedSession.startedAt).toLocaleString("en-PH")}
          </p>
        </div>
        {viewedSession.report ? (
          <ReportView report={viewedSession.report} />
        ) : (
          <Alert>
            This session has no stored report yet — finish it (or answer its questions) to get scored feedback. The
            transcript below is kept exactly as saved.
          </Alert>
        )}
        <details className="rounded-md border bg-card">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
            Transcript — {viewedSession.transcript.length} question
            {viewedSession.transcript.length === 1 ? "" : "s"} (question / your answer)
          </summary>
          <div className="space-y-3 border-t px-4 py-3">
            {viewedSession.transcript.map((pair, i) => (
              <div key={i}>
                <p className="text-sm font-medium">
                  {i + 1}. {pair.questionText}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase text-muted-foreground">Your answer</p>
                <p className="mt-0.5 whitespace-pre-wrap text-xs">{pair.userAnswer}</p>
              </div>
            ))}
            {viewedSession.transcript.length === 0 && (
              <p className="text-sm text-muted-foreground">No questions were saved for this session.</p>
            )}
          </div>
        </details>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Active interview
  // -------------------------------------------------------------------------
  const question = questions[currentIdx];
  const answeredCount = answeredIds.size;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">
            {INTERVIEW_TYPE_LABELS[interviewType]} · {difficulty} mode
          </p>
          <p className="text-xs text-muted-foreground">
            {answeredCount} of {questions.length} answered
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">
            <Clock className="mr-1 h-3 w-3" aria-hidden />
            {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
          </Badge>
          <Button variant="outline" size="sm" onClick={finish} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            End & get report
          </Button>
        </div>
      </div>
      <Progress value={progress} className="h-1.5" />

      {!question ? (
        <Skeleton className="h-48 w-full" />
      ) : lastFeedback ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4 text-primary" aria-hidden />
              Feedback on your answer
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ScoreBars scores={lastFeedback.scores} />
            {lastFeedback.strengths.length > 0 && (
              <ul className="space-y-1">
                {lastFeedback.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-sm">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden /> {s}
                  </li>
                ))}
              </ul>
            )}
            {lastFeedback.improvements.length > 0 && (
              <ul className="space-y-1">
                {lastFeedback.improvements.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-sm">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden /> {s}
                  </li>
                ))}
              </ul>
            )}
            {lastFeedback.followUp && (
              <Alert>
                <p className="font-medium">The interviewer follows up:</p>
                <p className="mt-1">{lastFeedback.followUp}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  (It has been added as the next question in this session.)
                </p>
              </Alert>
            )}
            <Button onClick={nextQuestion}>
              Next question <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge variant="info">
                {question.source === "follow-up" ? "Interviewer follow-up" : `Question ${currentIdx + 1}`}
              </Badge>
              <Badge variant="outline">{question.category}</Badge>
            </div>
            <CardTitle className="mt-2 text-lg leading-relaxed">{question.questionText}</CardTitle>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {speech.tts && (
                <Button variant="outline" size="sm" onClick={() => readQuestionAloud(question.questionText)}>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden /> Read question aloud
                </Button>
              )}
              {(speech.tts || speech.dictation) && (
                <Button variant="ghost" size="sm" onClick={stopSpeaking}>
                  Stop audio
                </Button>
              )}
            </div>
            {difficulty === "coaching" && question.whyAsked && (
              <CardDescription>
                <strong>Why they ask:</strong> {question.whyAsked} <br />
                <strong>Tip:</strong> {question.answerStructure}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="answer">Your answer (write like you would speak)</Label>
            <Textarea
              id="answer"
              rows={7}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Take a moment to structure your answer — 3–6 sentences is enough for most questions."
            />
            {(speech.dictation || speech.tts) && (
              <p className="text-[11px] text-muted-foreground">
                Voice features use your browser&apos;s speech services. Audio is processed by your browser/OS and is
                <strong> never recorded or stored</strong> by CareerForge — only the text in this box is saved as
                your transcript.
              </p>
            )}
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {answerText.trim().split(/\s+/).filter(Boolean).length} words · aim for 2–3 minutes out loud
              </p>
              <div className="flex gap-2">
                {speech.dictation && (
                  <Button
                    variant={listening ? "destructive" : "outline"}
                    onClick={toggleDictation}
                    aria-pressed={listening}
                  >
                    {listening ? <MicOff className="h-4 w-4" aria-hidden /> : <Mic className="h-4 w-4" aria-hidden />}
                    {listening ? "Stop dictation" : "Dictate answer"}
                  </Button>
                )}
                <Button variant="ghost" onClick={nextQuestion}>
                  Skip
                </Button>
                <Button onClick={submitAnswer} disabled={busy || !answerText.trim()}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                  Submit answer
                </Button>
              </div>
            </div>
            {difficulty === "strict" && (
              <p className="text-xs text-muted-foreground">
                Strict mode: you will not see feedback until the end, like a real interview.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

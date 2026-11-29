"use client";

/**
 * Personalized question packs (PROJECT_SPEC §11): every question shows why it
 * is asked, what it evaluates, the answer structure, common mistakes, and — when
 * the user's real profile supports it — an example answer built ONLY from their
 * own background (never invented).
 */
import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Loader2, MessageSquare, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import {
  QUESTION_BANK,
  questionById,
} from "@/lib/interview/question-bank";
import { suggestAnswer, type SuggestedAnswer } from "@/lib/interview/answers";
import {
  INTERVIEW_TYPES,
  INTERVIEW_TYPE_LABELS,
  type BankQuestion,
  type InterviewType,
} from "@/types/interview";
import type { ProfileDto } from "@/types/profile";

function QuestionCard({
  question,
  profile,
  onPractice,
}: {
  question: BankQuestion;
  profile: ProfileDto | null;
  onPractice: (question: BankQuestion) => void;
}) {
  const [suggestion, setSuggestion] = useState<SuggestedAnswer | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const showSuggestion = () => setSuggestion(suggestAnswer(profile, question));

  const saveToBank = async () => {
    setSaving(true);
    try {
      await fetch("/api/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deck: "Interview Prep",
          front: question.questionText,
          back: `${question.answerStructure}\n\nMy answer: [write it in your own words]`,
        }),
      });
      setSaved(true);
    } catch {
      setSaved(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-base leading-relaxed">{question.questionText}</CardTitle>
          <div className="flex shrink-0 gap-1">
            {question.gapRelated && <Badge variant="warning">Gap-related</Badge>}
            <Badge variant="outline">{question.difficulty}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-md border bg-background p-2.5">
            <p className="text-[10px] font-semibold uppercase text-muted-foreground">Why they ask</p>
            <p className="mt-1 text-xs">{question.whyAsked}</p>
          </div>
          <div className="rounded-md border bg-background p-2.5">
            <p className="text-[10px] font-semibold uppercase text-muted-foreground">What they evaluate</p>
            <p className="mt-1 text-xs">{question.evaluating}</p>
          </div>
        </div>
        <div className="rounded-md border bg-background p-2.5">
          <p className="text-[10px] font-semibold uppercase text-muted-foreground">Recommended structure</p>
          <p className="mt-1 text-xs">{question.answerStructure}</p>
        </div>
        {question.commonMistakes.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold uppercase text-destructive">Common mistakes</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
              {question.commonMistakes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        {question.followUps.length > 0 && (
          <p className="text-xs text-muted-foreground">
            <strong>Likely follow-ups:</strong> {question.followUps.join(" · ")}
          </p>
        )}

        {suggestion && (
          <div className="rounded-md border bg-background p-2.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
              <p className="text-xs font-semibold">Example built from YOUR profile</p>
            </div>
            {suggestion.text ? (
              <p className="mt-1.5 whitespace-pre-wrap text-xs">{suggestion.text}</p>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Not enough real information in your profile to build an honest example yet.
              </p>
            )}
            {suggestion.missingEvidence.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {suggestion.missingEvidence.map((m) => (
                  <Badge key={m} variant="warning">
                    {m}
                  </Badge>
                ))}
              </div>
            )}
            <p className="mt-2 text-[11px] italic text-muted-foreground">{suggestion.guidance}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={showSuggestion}>
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Example answer (from my profile)
          </Button>
          <Button size="sm" variant="outline" onClick={saveToBank} disabled={saving || saved}>
            {saved ? <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden /> : <BookOpen className="h-3.5 w-3.5" aria-hidden />}
            {saved ? "Saved to Answer Bank" : "Save to Answer Bank"}
          </Button>
          <Button size="sm" onClick={() => onPractice(question)}>
            <MessageSquare className="h-3.5 w-3.5" aria-hidden /> Practice in mock interview
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function AiQuestionGenerator({ onPractice }: { onPractice: (question: BankQuestion) => void }) {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<Array<{
    questionText: string;
    whyAsked: string;
    evaluating: string;
    answerStructure: string;
  }> | null>(null);
  const [disclaimer, setDisclaimer] = useState("");

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/interviews/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName: company || undefined, roleName: role || undefined, count: 8 }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Generation failed");
      setGenerated(body.questions);
      setDisclaimer(body.disclaimer ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden />
          Company-specific practice questions (AI)
        </CardTitle>
        <CardDescription>
          Requires a configured AI provider. Generated questions are <strong>practice material</strong>, never
          the company&apos;s actual interview questions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Company name"
            placeholder="Company (optional)"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="flex h-9 w-44 rounded-md border border-input bg-background px-3 text-sm shadow-sm"
          />
          <input
            aria-label="Role name"
            placeholder="Role (optional)"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="flex h-9 w-44 rounded-md border border-input bg-background px-3 text-sm shadow-sm"
          />
          <Button size="sm" onClick={generate} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Sparkles className="h-3.5 w-3.5" aria-hidden />}
            Generate
          </Button>
        </div>
        {error && <Alert variant="destructive">{error}</Alert>}
        {generated && (
          <div className="space-y-2">
            <Alert>
              {disclaimer ||
                "These are AI-generated practice questions, not the exact questions this company will ask."}
            </Alert>
            {generated.map((g, i) => (
              <div key={i} className="rounded-md border bg-background p-2.5">
                <p className="text-sm font-medium">{g.questionText}</p>
                {g.whyAsked && <p className="mt-1 text-xs text-muted-foreground">Why: {g.whyAsked}</p>}
                {g.answerStructure && (
                  <p className="mt-1 text-xs text-muted-foreground">Structure: {g.answerStructure}</p>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() =>
                    onPractice({
                      id: `ai_${i}`,
                      interviewType: "behavioral",
                      category: "ai-generated",
                      questionText: g.questionText,
                      whyAsked: g.whyAsked,
                      evaluating: g.evaluating,
                      answerStructure: g.answerStructure,
                      commonMistakes: [],
                      difficulty: "standard",
                      followUps: [],
                    })
                  }
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden /> Practice
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function QuestionPacksView({ onPractice }: { onPractice: (question: BankQuestion) => void }) {
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((body) => setProfile(body.profile ?? null))
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  const byType = useMemo(() => {
    const map = new Map<InterviewType, BankQuestion[]>();
    for (const t of INTERVIEW_TYPES) {
      map.set(t, QUESTION_BANK.filter((question) => question.interviewType === t));
    }
    return map;
  }, []);

  return (
    <div className="space-y-4">
      {!loaded ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <>
          {!profile && (
            <Alert>
              Complete <strong>My Profile</strong> to unlock example answers built from your real background.
              Without it, you still get structures and mistake lists for every question.
            </Alert>
          )}
          <AiQuestionGenerator onPractice={onPractice} />
          <Tabs defaultValue="hr">
            <TabsList className="flex h-auto flex-wrap">
              {INTERVIEW_TYPES.map((t) => (
                <TabsTrigger key={t} value={t}>
                  {INTERVIEW_TYPE_LABELS[t].replace(" Interview", "")}
                </TabsTrigger>
              ))}
            </TabsList>
            {INTERVIEW_TYPES.map((t) => (
              <TabsContent key={t} value={t} className="mt-4 space-y-3">
                {(byType.get(t) ?? []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No bank questions for this type yet — the AI generator (optional, requires a provider) and
                    more bank content are planned as the Phase 2 rollout continues.
                  </p>
                ) : (
                  (byType.get(t) ?? []).map((question) => (
                    <QuestionCard key={question.id} question={question} profile={profile} onPractice={onPractice} />
                  ))
                )}
              </TabsContent>
            ))}
          </Tabs>
        </>
      )}
    </div>
  );
}

// Re-exported for the coach page to look up a bank question by id.
export { questionById };

"use client";

/**
 * Personalized Learning Roadmap (PROJECT_SPEC §17).
 *
 * Generates deterministic 7/14/30/60/90-day plans from the user's real weak
 * spots (assessment misses, target-role skill gaps) and target role, keeps the
 * saved plans, and tracks task status. Honesty rules: assumptions and the
 * disclaimer are always displayed with the plan, resources are free-only and
 * labeled, mastered topics are skipped, and nothing is invented — when there is
 * no evidence of a gap the generator's own fallback topics are used.
 */
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Compass,
  ExternalLink,
  Info,
  Loader2,
  Pencil,
  Play,
  Plus,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, Skeleton } from "@/components/ui/misc";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/primitives";
import { CAREER_PATHS } from "@/lib/careers/paths";
import { cn, formatDate } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Response shapes (mirror src/app/api/roadmap/route.ts)
// ---------------------------------------------------------------------------

type TaskStatus = "pending" | "in-progress" | "done" | "skipped";

interface PlanResource {
  title: string;
  url: string;
  free: boolean;
}

interface PlanTask {
  id: number;
  day: number;
  title: string;
  objective: string;
  explanation: string;
  resources: PlanResource[];
  exercise: string;
  knowledgeCheck: string;
  estimatedMinutes: number;
  status: TaskStatus;
  completedAt: number | null;
}

interface SavedPlan {
  id: number;
  title: string;
  planType: string;
  targetRole: string | null;
  status: string;
  startDate: string | null;
  totalMinutes: number;
  assumptions: string;
  disclaimer: string;
  tasks: PlanTask[];
}

interface SavedPlanSummary {
  id: number;
  title: string;
  planType: string;
  targetRole: string | null;
  status: string;
  startDate: string | null;
  createdAt: number;
  progress: { total: number; done: number; percent: number };
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "To do",
  "in-progress": "In progress",
  done: "Done",
  skipped: "Skipped",
};

const STATUS_ORDER: TaskStatus[] = ["pending", "in-progress", "done", "skipped"];

function statusBadgeVariant(status: TaskStatus): "outline" | "info" | "success" | "optional" {
  if (status === "done") return "success";
  if (status === "in-progress") return "info";
  if (status === "skipped") return "optional";
  return "outline";
}

const PLAN_LENGTHS = [7, 14, 30, 60, 90] as const;

/**
 * Phase grouping. generateRoadmap() lays out sequential days: learn (45%),
 * practice (35%), then prove & apply (the rest) — one task per day. Rebuild the
 * same boundaries from the task count so saved plans group identically.
 */
function phaseGroups(tasks: PlanTask[]): Array<{ key: string; label: string; blurb: string; tasks: PlanTask[] }> {
  const days = tasks.length;
  const learnDays = Math.max(1, Math.round(days * 0.45));
  const practiceDays = Math.max(1, Math.round(days * 0.35));
  const phaseOf = (day: number): number => (day <= learnDays ? 0 : day <= learnDays + practiceDays ? 1 : 2);
  const meta = [
    { key: "learn", label: "Phase 1 · Learn", blurb: "Build core knowledge with active recall." },
    { key: "practice", label: "Phase 2 · Practice", blurb: "Turn knowledge into concrete, showable artifacts." },
    { key: "prove", label: "Phase 3 · Prove & apply", blurb: "Portfolio, resume, interviews, applications." },
  ];

  const groups: Array<{ key: string; label: string; blurb: string; tasks: PlanTask[] }> = [];
  for (const task of tasks) {
    const phase = meta[phaseOf(task.day)];
    const last = groups[groups.length - 1];
    if (last && last.key === phase.key) {
      last.tasks.push(task);
    } else {
      groups.push({ ...phase, tasks: [task] });
    }
  }
  for (const group of groups) {
    const first = group.tasks[0]?.day ?? 1;
    const lastDay = group.tasks[group.tasks.length - 1]?.day ?? first;
    group.label = `${group.label} · Days ${first}${lastDay > first ? `–${lastDay}` : ""}`;
  }
  return groups;
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function RoadmapView() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <RoadmapViewInner />
    </Suspense>
  );
}

function RoadmapViewInner() {
  const searchParams = useSearchParams();

  const [targetRole, setTargetRole] = useState<string>("none");
  const [planDays, setPlanDays] = useState<number>(30);
  const [studyMinutes, setStudyMinutes] = useState<number>(120);
  const [manualTopics, setManualTopics] = useState<string[]>([]);
  const [topicInput, setTopicInput] = useState("");

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [savedPlans, setSavedPlans] = useState<SavedPlanSummary[] | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [savingTaskId, setSavingTaskId] = useState<number | null>(null);

  const loadSaved = useCallback(() => {
    fetch("/api/roadmap")
      .then((res) => res.json())
      .then((body: { roadmaps?: SavedPlanSummary[]; error?: string }) => {
        if (body.error) throw new Error(body.error);
        setSavedPlans(body.roadmaps ?? []);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  // ?role=<title> preselects the target role (navigated from Career Paths).
  useEffect(() => {
    const role = searchParams.get("role");
    if (!role) return;
    const exact = CAREER_PATHS.find((p) => p.title.toLowerCase() === role.trim().toLowerCase());
    if (exact) {
      setTargetRole(exact.title);
      return;
    }
    const loose = CAREER_PATHS.find((p) => {
      const needle = role.trim().toLowerCase();
      return p.title.toLowerCase().includes(needle) || needle.includes(p.title.toLowerCase());
    });
    if (loose) setTargetRole(loose.title);
  }, [searchParams]);

  const roleOptions = useMemo(() => {
    const titles = CAREER_PATHS.map((p) => p.title);
    if (targetRole !== "none" && !titles.includes(targetRole)) return [...titles, targetRole];
    return titles;
  }, [targetRole]);

  const addTopic = () => {
    const value = topicInput.trim();
    if (!value) return;
    setManualTopics((prev) => (prev.some((t) => t.toLowerCase() === value.toLowerCase()) ? prev : [...prev, value]));
    setTopicInput("");
  };

  const generate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole === "none" ? null : targetRole,
          planDays,
          studyMinutesPerDay: Math.max(15, Math.min(360, Math.round(studyMinutes) || 120)),
          // Empty chips = auto-detected from the user's evidence (server-side).
          weakTopics: manualTopics.length > 0 ? manualTopics : undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not generate the plan");

      // Reload the persisted plan so every task has an id and status for tracking.
      const savedRes = await fetch(`/api/roadmap?id=${body.roadmapId}`);
      const savedBody = await savedRes.json();
      if (!savedRes.ok || !savedBody.plan) throw new Error(savedBody.error ?? "Could not load the saved plan");
      setPlan(savedBody.plan as SavedPlan);
      setExpanded(new Set());
      loadSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  };

  const openPlan = async (id: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/roadmap?id=${id}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load the plan");
      setPlan(body.plan as SavedPlan);
      setExpanded(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const deletePlan = async (id: number) => {
    if (!window.confirm("Delete this roadmap and all of its tasks? This cannot be undone.")) return;
    setError(null);
    try {
      const res = await fetch(`/api/roadmap?id=${id}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Could not delete the plan");
      if (plan?.id === id) setPlan(null);
      loadSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const setTaskStatus = async (taskId: number, status: TaskStatus) => {
    setSavingTaskId(taskId);
    setError(null);
    try {
      const res = await fetch("/api/roadmap", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, status }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not update the task");
      const updated = body.task as PlanTask;
      setPlan((prev) =>
        prev
          ? { ...prev, tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status: updated.status, completedAt: updated.completedAt } : t)) }
          : prev
      );
      loadSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingTaskId(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <p className="font-medium">Something went wrong.</p>
          <p className="mt-1">{error}</p>
        </Alert>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Generator form                                                    */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader>
          <CardTitle>Build a learning plan</CardTitle>
          <CardDescription>
            Plans are generated from your recorded evidence — assessment misses, low-scoring topics, and the
            skill gaps of your target role. Topics you already demonstrated (assessment score ≥ 80) are
            skipped. Deterministic and free — no AI required.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="target-role">Target role</Label>
              <Select value={targetRole} onValueChange={setTargetRole}>
                <SelectTrigger id="target-role">
                  <SelectValue placeholder="Choose a target role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No specific role (job-readiness plan)</SelectItem>
                  {roleOptions.map((title) => (
                    <SelectItem key={title} value={title}>
                      {title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="study-minutes">Study minutes per day</Label>
              <Input
                id="study-minutes"
                type="number"
                min={15}
                max={360}
                step={15}
                value={studyMinutes}
                onChange={(e) => setStudyMinutes(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                The plan&apos;s time estimates assume this much focused study per day (15–360 minutes).
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Plan length</Label>
            <div className="flex flex-wrap gap-2">
              {PLAN_LENGTHS.map((days) => (
                <Button
                  key={days}
                  size="sm"
                  variant={planDays === days ? "default" : "outline"}
                  onClick={() => setPlanDays(days)}
                >
                  {days} days
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="weak-topic">Weak topics (optional override)</Label>
            {manualTopics.length === 0 ? (
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="info">auto-detected from your results</Badge>
                <span>
                  Leave this empty to build the plan from your assessment misses and target-role skill gaps.
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Using your {manualTopics.length} manual topic{manualTopics.length === 1 ? "" : "s"} instead of the
                auto-detected ones.
              </p>
            )}
            {manualTopics.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {manualTopics.map((topic) => (
                  <Badge key={topic} variant="secondary">
                    {topic}
                    <button
                      type="button"
                      aria-label={`Remove ${topic}`}
                      className="ml-1 rounded-full opacity-70 hover:opacity-100"
                      onClick={() => setManualTopics((prev) => prev.filter((t) => t !== topic))}
                    >
                      <X className="h-3 w-3" aria-hidden />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                id="weak-topic"
                placeholder='e.g. "SQL joins", "subnetting" — press Enter to add'
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTopic();
                  }
                }}
              />
              <Button variant="outline" onClick={addTopic}>
                <Plus className="h-4 w-4" aria-hidden />
                Add
              </Button>
            </div>
          </div>

          <Button onClick={generate} disabled={generating}>
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Compass className="h-4 w-4" aria-hidden />
            )}
            Generate plan
          </Button>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Plan view                                                         */}
      {/* ---------------------------------------------------------------- */}
      {plan && <PlanView plan={plan} savingTaskId={savingTaskId} expanded={expanded} setExpanded={setExpanded} onStatus={setTaskStatus} onBack={() => setPlan(null)} />}

      {/* ---------------------------------------------------------------- */}
      {/* Saved plans                                                       */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpen className="h-4 w-4 text-primary" aria-hidden />
            Saved plans
          </CardTitle>
          <CardDescription>Progress is done / total tasks. Delete removes the plan and its tasks.</CardDescription>
        </CardHeader>
        <CardContent>
          {savedPlans === null ? (
            <Skeleton className="h-20 w-full" />
          ) : savedPlans.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No saved plans yet — generate your first plan above. It is saved automatically.
            </p>
          ) : (
            <ul className="space-y-3">
              {savedPlans.map((saved) => (
                <li key={saved.id} className="rounded-md border bg-background p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{saved.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant="info">{saved.planType === "custom" ? "custom length" : `${saved.planType}-day`}</Badge>
                        {saved.targetRole && <Badge variant="secondary">{saved.targetRole}</Badge>}
                        <span className="text-xs text-muted-foreground">
                          Starts {saved.startDate ? formatDate(new Date(`${saved.startDate}T00:00:00`)) : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" onClick={() => openPlan(saved.id)}>
                        Open
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => deletePlan(saved.id)}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Progress value={saved.progress.percent} className="h-1.5 flex-1" />
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {saved.progress.done}/{saved.progress.total} done ({saved.progress.percent}%)
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Plan view (freshly generated or opened from saved plans)
// ---------------------------------------------------------------------------

function PlanView({
  plan,
  savingTaskId,
  expanded,
  setExpanded,
  onStatus,
  onBack,
}: {
  plan: SavedPlan;
  savingTaskId: number | null;
  expanded: Set<number>;
  setExpanded: (value: Set<number>) => void;
  onStatus: (taskId: number, status: TaskStatus) => void;
  onBack: () => void;
}) {
  const groups = useMemo(() => phaseGroups(plan.tasks), [plan.tasks]);
  const done = plan.tasks.filter((t) => t.status === "done").length;
  const total = plan.tasks.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const toggleTask = (taskId: number) => {
    const next = new Set(expanded);
    if (next.has(taskId)) next.delete(taskId);
    else next.add(taskId);
    setExpanded(next);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>{plan.title}</CardTitle>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant="info">{plan.planType === "custom" ? "custom length" : `${plan.planType}-day plan`}</Badge>
              {plan.targetRole && <Badge variant="secondary">{plan.targetRole}</Badge>}
              <Badge variant="outline">≈{Math.round((plan.totalMinutes / 60) * 10) / 10} h total</Badge>
              {plan.startDate && (
                <span className="text-xs text-muted-foreground">
                  Starts {formatDate(new Date(`${plan.startDate}T00:00:00`))}
                </span>
              )}
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Close plan
          </Button>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Progress value={percent} className="h-2 flex-1" />
          <span className="text-xs tabular-nums text-muted-foreground">
            {done}/{total} done ({percent}%)
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Assumptions + disclaimer — both mandatory */}
        <Alert variant="info">
          <span className="inline-flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <strong>Assumptions:</strong> {plan.assumptions}
            </span>
          </span>
        </Alert>
        <Alert variant="warning">
          <span className="inline-flex items-start gap-2">
            <Target className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{plan.disclaimer}</span>
          </span>
        </Alert>

        {/* Phases with day ranges */}
        {groups.map((group) => (
          <div key={group.label}>
            <div className="mb-2">
              <p className="section-title">{group.label}</p>
              <p className="text-xs text-muted-foreground">{group.blurb}</p>
            </div>
            <div className="space-y-2">
              {group.tasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  expanded={expanded.has(task.id)}
                  saving={savingTaskId === task.id}
                  onToggle={() => toggleTask(task.id)}
                  onStatus={onStatus}
                />
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Task row
// ---------------------------------------------------------------------------

function TaskRow({
  task,
  expanded,
  saving,
  onToggle,
  onStatus,
}: {
  task: PlanTask;
  expanded: boolean;
  saving: boolean;
  onToggle: () => void;
  onStatus: (taskId: number, status: TaskStatus) => void;
}) {
  return (
    <div className="rounded-md border bg-background">
      <button
        type="button"
        className="flex w-full items-center gap-3 p-3 text-left"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <Badge variant="secondary" className="shrink-0">
          Day {task.day}
        </Badge>
        <span className="min-w-0 flex-1 font-medium">{task.title}</span>
        <span className="text-xs tabular-nums text-muted-foreground">≈{task.estimatedMinutes} min</span>
        <Badge variant={statusBadgeVariant(task.status)}>{STATUS_LABELS[task.status]}</Badge>
        <ChevronDown className={cn("h-4 w-4 shrink-0 opacity-60 transition-transform", expanded && "rotate-180")} aria-hidden />
      </button>

      {expanded && (
        <div className="space-y-3 border-t p-3">
          <div>
            <p className="section-title">Objective</p>
            <p className="text-sm">{task.objective}</p>
          </div>
          <div>
            <p className="section-title">Why this matters</p>
            <p className="text-sm text-muted-foreground">{task.explanation}</p>
          </div>
          {task.resources.length > 0 && (
            <div>
              <p className="section-title">Resources</p>
              <ul className="space-y-1">
                {task.resources.map((resource) => (
                  <li key={resource.url}>
                    <a
                      href={resource.url}
                      target={resource.url.startsWith("http") ? "_blank" : undefined}
                      rel={resource.url.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-2"
                    >
                      {resource.url.startsWith("http") && <ExternalLink className="h-3.5 w-3.5" aria-hidden />}
                      {resource.title}
                      {resource.free && <Badge variant="success">Free</Badge>}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="section-title">Practical exercise</p>
            <p className="text-sm">{task.exercise}</p>
          </div>
          <div>
            <p className="section-title">Knowledge check</p>
            <p className="text-sm">{task.knowledgeCheck}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Status:</span>
            {STATUS_ORDER.map((status) => (
              <Button
                key={status}
                size="sm"
                variant={task.status === status ? (status === "done" ? "success" : "default") : "outline"}
                disabled={saving}
                onClick={() => onStatus(task.id, status)}
              >
                {status === "done" ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : status === "in-progress" ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pencil className="h-3.5 w-3.5" aria-hidden />}
                {STATUS_LABELS[status]}
              </Button>
            ))}
            {saving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
          </div>
        </div>
      )}
    </div>
  );
}

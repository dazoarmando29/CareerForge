"use client";

/**
 * Portfolio & Project Builder (PROJECT_SPEC §22).
 * Blueprint library → saved projects with progress tracking, links/screenshots,
 * and resume-ready material. Honesty rule: only projects the user actually
 * completed may be presented as experience — the banner says so, always.
 */
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Hammer,
  Image as ImageIcon,
  LayoutList,
  Link2,
  ListChecks,
  Loader2,
  PencilLine,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
  Checkbox,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import {
  PROJECT_BLUEPRINTS,
  blueprintsForRole,
  type ProjectBlueprint,
} from "@/lib/careers/portfolio-projects";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types (mirror the /api/portfolio DTO)
// ---------------------------------------------------------------------------

interface RequirementsPayload {
  items: string[];
  steps: string[];
}

interface PortfolioProjectDto {
  id: number;
  title: string;
  objective: string | null;
  targetRole: string | null;
  skills: string[];
  requirements: RequirementsPayload;
  stack: string | null;
  difficulty: string;
  milestones: string[];
  testingRequirements: string[];
  readmeOutline: string[];
  resumeBullets: string[];
  interviewQuestions: string[];
  links: string[];
  screenshots: string[];
  progress: number;
  status: string;
  createdAt: number;
  updatedAt: number;
}

type ProjectStatus = "planned" | "in-progress" | "completed";

const STATUS_OPTIONS: Array<{ value: ProjectStatus; label: string }> = [
  { value: "planned", label: "Planned" },
  { value: "in-progress", label: "In progress" },
  { value: "completed", label: "Completed" },
];

const STATUS_BADGE: Record<string, "info" | "warning" | "success"> = {
  planned: "info",
  "in-progress": "warning",
  completed: "success",
};

const DIFFICULTY_BADGE: Record<string, "success" | "warning" | "critical"> = {
  beginner: "success",
  intermediate: "warning",
  advanced: "critical",
};

/** All target roles across the blueprint library, for the filter select. */
const ALL_ROLES: string[] = (() => {
  const roles = new Set<string>();
  for (const bp of PROJECT_BLUEPRINTS) bp.targetRoles.forEach((r) => roles.add(r));
  return [...roles].sort((a, b) => a.localeCompare(b));
})();

function stackChips(stack: string | null): string[] {
  return (stack ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Blueprint library
// ---------------------------------------------------------------------------

function BlueprintCard({
  blueprint,
  starting,
  onStart,
}: {
  blueprint: ProjectBlueprint;
  starting: boolean;
  onStart: (bp: ProjectBlueprint) => void;
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle className="text-base">{blueprint.title}</CardTitle>
          <Badge variant={DIFFICULTY_BADGE[blueprint.difficulty] ?? "secondary"}>{blueprint.difficulty}</Badge>
        </div>
        <CardDescription>{blueprint.objective}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Skills you practice</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {blueprint.skills.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not specified</p>
            ) : (
              blueprint.skills.map((s) => (
                <Badge key={s} variant="secondary">
                  {s}
                </Badge>
              ))
            )}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Suggested stack</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {blueprint.stack.length === 0 ? (
              <p className="text-sm text-muted-foreground">Your choice</p>
            ) : (
              blueprint.stack.map((s) => (
                <Badge key={s} variant="outline">
                  {s}
                </Badge>
              ))
            )}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Fits these roles</p>
          <p className="mt-1 text-sm text-muted-foreground">{blueprint.targetRoles.join(" · ")}</p>
        </div>
        <div className="mt-auto pt-1">
          <Button className="w-full" onClick={() => onStart(blueprint)} disabled={starting}>
            {starting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Hammer className="h-4 w-4" aria-hidden />
            )}
            Start this project
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Saved project card
// ---------------------------------------------------------------------------

function CopyButton({ copyKey, text, copiedKey, onCopy }: { copyKey: string; text: string; copiedKey: string | null; onCopy: (key: string, text: string) => void }) {
  const copied = copiedKey === copyKey;
  return (
    <Button size="sm" variant="outline" onClick={() => onCopy(copyKey, text)}>
      {copied ? (
        <>
          <ClipboardCheck className="h-3.5 w-3.5 text-success" aria-hidden />
          Copied
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden />
          Copy
        </>
      )}
    </Button>
  );
}

function ChipList({
  values,
  onRemove,
  emptyLabel,
}: {
  values: string[];
  onRemove: (value: string) => void;
  emptyLabel: string;
}) {
  if (values.length === 0) return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <span
          key={v}
          className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-0.5 text-xs"
        >
          <span className="max-w-[18rem] truncate">{v}</span>
          <button
            type="button"
            aria-label={`Remove ${v}`}
            className="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            onClick={() => onRemove(v)}
          >
            <X className="h-3 w-3" aria-hidden />
          </button>
        </span>
      ))}
    </div>
  );
}

function DetailList({ items, ordered = false }: { items: string[]; ordered?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Nothing listed yet.</p>;
  const className = "space-y-1.5 text-sm";
  if (ordered) {
    return (
      <ol className={cn(className, "list-decimal pl-5")}>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ol>
    );
  }
  return (
    <ul className={cn(className, "list-disc pl-5")}>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function ProjectCard({
  project,
  busy,
  expanded,
  onToggle,
  onUpdate,
  onDelete,
}: {
  project: PortfolioProjectDto;
  busy: boolean;
  expanded: boolean;
  onToggle: () => void;
  onUpdate: (id: number, patch: Record<string, unknown>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [linkDraft, setLinkDraft] = useState("");
  const [shotDraft, setShotDraft] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  // The schema has no `notes` column, so the objective text doubles as the
  // user's editable notes field (PATCH /api/portfolio/[id] accepts `objective`).
  const [titleDraft, setTitleDraft] = useState(project.title);
  const [notesDraft, setNotesDraft] = useState(project.objective ?? "");
  const [progressDraft, setProgressDraft] = useState(project.progress);
  const [doneMilestones, setDoneMilestones] = useState<Set<number>>(new Set());

  useEffect(() => {
    setProgressDraft(project.progress);
    setTitleDraft(project.title);
    setNotesDraft(project.objective ?? "");
  }, [project.progress, project.title, project.objective]);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 2000);
    } catch {
      window.alert("Could not copy to the clipboard — please select and copy the text manually.");
    }
  };

  const requirements = project.requirements ?? { items: [], steps: [] };
  const statusBadge = STATUS_BADGE[project.status] ?? "secondary";

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-[12rem] flex-1">
            <CardTitle className="text-base">{project.title}</CardTitle>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge variant={statusBadge}>{STATUS_OPTIONS.find((s) => s.value === project.status)?.label ?? project.status}</Badge>
              <Badge variant={DIFFICULTY_BADGE[project.difficulty] ?? "secondary"}>{project.difficulty}</Badge>
              {project.targetRole && <Badge variant="outline">{project.targetRole}</Badge>}
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={onToggle} aria-expanded={expanded}>
            {expanded ? "Hide details" : "Show details"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress + status */}
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Progress
              value={project.progress}
              indicatorClassName={project.status === "completed" ? "bg-success" : "bg-primary"}
            />
            <span className="w-12 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
              {project.progress}%
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_OPTIONS.map((s) => (
              <Button
                key={s.value}
                size="sm"
                variant={project.status === s.value ? "default" : "outline"}
                disabled={busy}
                onClick={() => void onUpdate(project.id, { status: s.value })}
              >
                {s.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={`progress-${project.id}`} className="text-xs text-muted-foreground">
              Progress
            </Label>
            <input
              id={`progress-${project.id}`}
              type="range"
              min={0}
              max={100}
              step={5}
              value={progressDraft}
              onChange={(e) => setProgressDraft(Number(e.target.value))}
              className="h-2 w-40 accent-primary"
            />
            <span className="text-sm tabular-nums">{progressDraft}%</span>
            {progressDraft !== project.progress && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void onUpdate(project.id, { progress: progressDraft })}>
                Save progress
              </Button>
            )}
          </div>
        </div>

        {expanded && (
          <div className="space-y-4 border-t pt-4">
            {project.objective && <p className="text-sm text-muted-foreground">{project.objective}</p>}

            {(project.skills.length > 0 || stackChips(project.stack).length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {project.skills.map((s) => (
                  <Badge key={s} variant="secondary">
                    {s}
                  </Badge>
                ))}
                {stackChips(project.stack).map((s) => (
                  <Badge key={s} variant="outline">
                    {s}
                  </Badge>
                ))}
              </div>
            )}

            {/* Requirements + steps — kept separate per the API storage convention */}
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <ListChecks className="h-3.5 w-3.5" aria-hidden />
                  Build steps
                </p>
                <div className="mt-2">
                  <DetailList items={requirements.steps} ordered />
                </div>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <LayoutList className="h-3.5 w-3.5" aria-hidden />
                  Requirements
                </p>
                <div className="mt-2">
                  <DetailList items={requirements.items} />
                </div>
              </div>
            </div>

            {/* Milestones checklist */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                Milestones
              </p>
              {project.milestones.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">No milestones defined.</p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {project.milestones.map((m, i) => {
                    const done = doneMilestones.has(i);
                    return (
                      <label key={i} className="flex items-start gap-2 text-sm">
                        <Checkbox
                          checked={done}
                          onCheckedChange={(v) =>
                            setDoneMilestones((prev) => {
                              const next = new Set(prev);
                              if (v === true) next.add(i);
                              else next.delete(i);
                              return next;
                            })
                          }
                          aria-label={m}
                        />
                        <span className={cn(done && "text-muted-foreground line-through")}>{m}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Testing requirements */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Target className="h-3.5 w-3.5" aria-hidden />
                Testing requirements
              </p>
              <div className="mt-2">
                <DetailList items={project.testingRequirements} />
              </div>
            </div>

            {/* README outline */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" aria-hidden />
                README outline
              </p>
              <div className="mt-2">
                <DetailList items={project.readmeOutline} ordered />
              </div>
            </div>

            {/* Resume bullets — copy only, never auto-added to any resume */}
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Resume bullet suggestions
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use these only for work you actually did. Edit them to match the truth of your project.
              </p>
              <div className="mt-2 space-y-2">
                {project.resumeBullets.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No suggestions yet.</p>
                ) : (
                  project.resumeBullets.map((b, i) => (
                    <div key={i} className="flex flex-wrap items-start justify-between gap-2 rounded-md border bg-background p-2.5">
                      <p className="min-w-[12rem] flex-1 text-sm">{b}</p>
                      <CopyButton
                        copyKey={`${project.id}-bullet-${i}`}
                        text={b}
                        copiedKey={copiedKey}
                        onCopy={copy}
                      />
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Interview questions */}
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Interview questions to prepare for
              </p>
              <div className="mt-2">
                <DetailList items={project.interviewQuestions} />
              </div>
            </div>

            {/* Links */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Link2 className="h-3.5 w-3.5" aria-hidden />
                Links (repo / demo)
              </p>
              <div className="mt-2">
                <ChipList
                  values={project.links}
                  emptyLabel="No links yet — add your repository or live demo URL."
                  onRemove={(v) => void onUpdate(project.id, { links: project.links.filter((l) => l !== v) })}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Input
                  placeholder="https://github.com/…"
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  className="max-w-md"
                  aria-label="New link URL"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !linkDraft.trim()}
                  onClick={() => {
                    const url = linkDraft.trim();
                    if (!url) return;
                    void onUpdate(project.id, { links: [...project.links, url] });
                    setLinkDraft("");
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Add link
                </Button>
              </div>
            </div>

            {/* Screenshots */}
            <div>
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <ImageIcon className="h-3.5 w-3.5" aria-hidden />
                Screenshots (URLs)
              </p>
              <div className="mt-2">
                <ChipList
                  values={project.screenshots}
                  emptyLabel="No screenshots yet — add hosted image URLs to show real proof of your work."
                  onRemove={(v) => void onUpdate(project.id, { screenshots: project.screenshots.filter((s) => s !== v) })}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Input
                  placeholder="https://…/screenshot.png"
                  value={shotDraft}
                  onChange={(e) => setShotDraft(e.target.value)}
                  className="max-w-md"
                  aria-label="New screenshot URL"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !shotDraft.trim()}
                  onClick={() => {
                    const url = shotDraft.trim();
                    if (!url) return;
                    void onUpdate(project.id, { screenshots: [...project.screenshots, url] });
                    setShotDraft("");
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Add screenshot
                </Button>
              </div>
            </div>

            {/* Edit title & notes / delete */}
            <div className="rounded-md border bg-background p-3">
              {editing ? (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label htmlFor={`title-${project.id}`}>Project title</Label>
                    <Input
                      id={`title-${project.id}`}
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`notes-${project.id}`}>Objective / notes</Label>
                    <Textarea
                      id={`notes-${project.id}`}
                      rows={3}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={busy || !titleDraft.trim()}
                      onClick={() => {
                        void onUpdate(project.id, { title: titleDraft.trim(), objective: notesDraft.trim() || null });
                        setEditing(false);
                      }}
                    >
                      Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Keep the title and notes accurate — they shape how you will talk about this project.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                      <PencilLine className="h-3.5 w-3.5" aria-hidden />
                      Edit title &amp; notes
                    </Button>
                    {confirmingDelete ? (
                      <>
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => void onDelete(project.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                          Yes, delete
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmingDelete(false)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setConfirmingDelete(true)}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function PortfolioBuilderView() {
  const [projects, setProjects] = useState<PortfolioProjectDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"library" | "projects">("library");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [startingId, setStartingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadProjects = async () => {
    setError(null);
    try {
      const res = await fetch("/api/portfolio");
      const body: { projects?: PortfolioProjectDto[]; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not load your projects");
      setProjects(body.projects ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setProjects([]);
    }
  };

  useEffect(() => {
    void loadProjects();
  }, []);

  const visibleBlueprints = useMemo(
    () => (roleFilter === "all" ? PROJECT_BLUEPRINTS : blueprintsForRole(roleFilter)),
    [roleFilter]
  );

  const startProject = async (bp: ProjectBlueprint) => {
    setStartingId(bp.id);
    setError(null);
    try {
      const res = await fetch("/api/portfolio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blueprintId: bp.id,
          title: bp.title,
          objective: bp.objective,
          targetRole: bp.targetRoles[0] ?? null,
          skills: bp.skills,
          requirements: bp.requirements,
          steps: bp.steps,
          stack: bp.stack,
          difficulty: bp.difficulty,
          milestones: bp.milestones,
          testingRequirements: bp.testingRequirements,
          readmeOutline: bp.readmeOutline,
          resumeBullets: bp.resumeBullets,
          interviewQuestions: bp.interviewQuestions,
          status: "planned",
          progress: 0,
        }),
      });
      const body: { project?: PortfolioProjectDto; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not start the project");
      const created = body.project;
      if (created) {
        setProjects((prev) => [created, ...(prev ?? [])]);
        setExpandedId(created.id);
        setTab("projects");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setStartingId(null);
    }
  };

  const updateProject = async (id: number, patch: Record<string, unknown>) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/portfolio/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body: { project?: PortfolioProjectDto; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Update failed");
      const updated = body.project;
      if (updated) {
        setProjects((prev) => prev?.map((p) => (p.id === id ? updated : p)) ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const deleteProject = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/portfolio/${id}`, { method: "DELETE" });
      const body: { error?: string } = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      setProjects((prev) => prev?.filter((p) => p.id !== id) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Alert variant="warning">
        <span className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <span>
            <strong>Only list projects you actually completed.</strong> Never present unfinished or
            AI-generated work as independent professional experience — interviewers will ask for
            details.
          </span>
        </span>
      </Alert>

      {error && (
        <Alert variant="destructive">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadProjects()}>
              <RefreshCw className="h-4 w-4" aria-hidden />
              Retry
            </Button>
          </div>
        </Alert>
      )}

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v === "projects" ? "projects" : "library")}
      >
        <TabsList>
          <TabsTrigger value="library">Blueprint library</TabsTrigger>
          <TabsTrigger value="projects">My projects{projects ? ` (${projects.length})` : ""}</TabsTrigger>
        </TabsList>

        <TabsContent value="library" className="mt-4 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="pb-role">Filter by target role</Label>
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger id="pb-role" className="w-full sm:w-80">
                  <SelectValue placeholder="All roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All roles</SelectItem>
                  {ALL_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              Every blueprint is a finishable, role-appropriate project with steps, milestones, and
              testing guidance — pick one and build it for real.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleBlueprints.map((bp) => (
              <BlueprintCard
                key={bp.id}
                blueprint={bp}
                starting={startingId === bp.id}
                onStart={startProject}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="projects" className="mt-4 space-y-4">
          {projects === null ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading your projects">
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : projects.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <div className="mx-auto max-w-xl text-center">
                  <Hammer className="mx-auto h-8 w-8 text-primary" aria-hidden />
                  <p className="mt-2 font-medium">No saved projects yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Open the <strong>Blueprint library</strong> tab, choose a project that fits your
                    target role, and press <strong>Start this project</strong>. You will get a full
                    plan: steps, milestones, testing requirements, and a README outline.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            projects.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                busy={busyId === p.id}
                expanded={expandedId === p.id}
                onToggle={() => setExpandedId((cur) => (cur === p.id ? null : p.id))}
                onUpdate={updateProject}
                onDelete={deleteProject}
              />
            ))
          )}
        </TabsContent>
      </Tabs>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Projects, links, and screenshots are stored locally in this app. Nothing is published or sent
        anywhere automatically.
      </p>
    </div>
  );
}

"use client";

/**
 * Interview Day Preparation (PROJECT_SPEC §25).
 * Schedule upcoming interviews (stored as `reminder` rows via /api/reminders,
 * with brief details mirrored to localStorage + the reminder's notes JSON) and
 * compile an honest day-of brief with buildDayPrep(): every section lists
 * missing pieces as to-dos instead of guessing, the checklist is filtered by
 * interview format and persisted per interview, and the emergency 15-minute
 * review is front and center when the interview is within 24 hours.
 */
import * as React from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Info,
  ListChecks,
  MapPin,
  Phone,
  Plus,
  Timer,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import { buildDayPrep, type BriefInput, type ChecklistItem, type DayPrepBrief } from "@/lib/interview/day-prep";
import { cn, formatDateTime, relativeDays } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types & storage
// ---------------------------------------------------------------------------

/** Drizzle row shape of `reminder` as returned by /api/reminders. */
interface ReminderRecord {
  id: number;
  type: string;
  title: string;
  dueAt: number;
  relatedType: string | null;
  relatedId: number | null;
  status: string;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Interview details kept alongside the reminder (no schema column for these). */
interface InterviewDetails {
  company: string;
  role: string;
  format: "on-site" | "video" | "phone";
  location: string;
  notes: string;
  companyOverview: string;
  jobSummary: string;
  /** Comma-separated technical topics to review. */
  technicalTopics: string;
}

const BRIEFS_KEY = "cf-interview-briefs";
const CHECKLISTS_KEY = "cf-interview-checklists";
const NOTE_MARKER = "__cfInterview";

const FORMAT_OPTIONS = ["on-site", "video", "phone"] as const;

function emptyDetails(): InterviewDetails {
  return {
    company: "",
    role: "",
    format: "video",
    location: "",
    notes: "",
    companyOverview: "",
    jobSummary: "",
    technicalTopics: "",
  };
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full / private mode — the reminder notes copy still survives.
  }
}

/** Details JSON written into the reminder `notes` column. */
function notesFromDetails(details: InterviewDetails): string {
  return JSON.stringify({ [NOTE_MARKER]: true, ...details });
}

/** Recover details: reminder notes JSON first, localStorage entry overrides. */
function detailsFor(reminder: ReminderRecord, stored: Record<string, InterviewDetails>): InterviewDetails {
  const base = emptyDetails();
  if (reminder.notes) {
    try {
      const parsed: unknown = JSON.parse(reminder.notes);
      if (parsed && typeof parsed === "object" && (parsed as Record<string, unknown>)[NOTE_MARKER] === true) {
        Object.assign(base, parsed);
      }
    } catch {
      // Plain-text notes — not our JSON payload; fall back to the title below.
    }
  }
  const local = stored[String(reminder.id)];
  const merged: InterviewDetails = { ...base, ...(local ?? {}) };
  if (!merged.company || !merged.role) {
    // Title format is "Interview: {role} at {company}" — best-effort fallback.
    const m = reminder.title.match(/^Interview:\s*(.+?)\s+at\s+(.+)$/i);
    if (m) {
      merged.role = merged.role || m[1];
      merged.company = merged.company || m[2];
    }
  }
  return merged;
}

function applyDetails(
  setStored: React.Dispatch<React.SetStateAction<Record<string, InterviewDetails>>>,
  id: number,
  details: InterviewDetails
): void {
  setStored((prev) => {
    const next = { ...prev, [String(id)]: details };
    saveJson(BRIEFS_KEY, next);
    return next;
  });
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function countdownLabel(ts: number): string {
  const diff = ts - Date.now();
  if (diff < 0) return relativeDays(ts);
  const hours = Math.round(diff / 3_600_000);
  if (hours < 1) return "in less than an hour";
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  return relativeDays(ts);
}

/** Date input value (YYYY-MM-DDThh:mm, local) from a unix-ms timestamp. */
function toDateTimeInput(ts: number | null): string {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const JSON_HEADERS = { "Content-Type": "application/json" };

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON body — handled by the status check below.
  }
  if (!res.ok) {
    const message =
      data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

const FORMAT_ICON: Record<string, typeof Video> = {
  "on-site": Building2,
  video: Video,
  phone: Phone,
};

function StatusBadge({ status }: { status: string }) {
  const variant = status === "done" ? "success" : status === "dismissed" ? "optional" : "info";
  return <Badge variant={variant}>{status === "pending" ? "Scheduled" : status === "done" ? "Done" : "Dismissed"}</Badge>;
}

// ---------------------------------------------------------------------------
// Add-interview dialog
// ---------------------------------------------------------------------------

interface FormState {
  company: string;
  role: string;
  when: string;
  format: "on-site" | "video" | "phone";
  location: string;
  notes: string;
}

function AddInterviewDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (reminder: ReminderRecord, details: InterviewDetails) => void;
}) {
  const [form, setForm] = React.useState<FormState>({
    company: "",
    role: "",
    when: "",
    format: "video",
    location: "",
    notes: "",
  });
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setForm({ company: "", role: "", when: "", format: "video", location: "", notes: "" });
      setError(null);
      setSaving(false);
    }
  }, [open]);

  const update = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const dueAt = new Date(form.when).getTime();
    if (!form.company.trim() || !form.role.trim()) {
      setError("Company and role are required.");
      return;
    }
    if (!form.when || Number.isNaN(dueAt)) {
      setError("A valid date and time is required.");
      return;
    }

    const details: InterviewDetails = {
      company: form.company.trim(),
      role: form.role.trim(),
      format: form.format,
      location: form.location.trim(),
      notes: form.notes.trim(),
      companyOverview: "",
      jobSummary: "",
      technicalTopics: "",
    };

    setSaving(true);
    try {
      const data = await fetchJson<{ created: boolean; reminder: ReminderRecord }>("/api/reminders", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({
          type: "interview",
          title: `Interview: ${details.role} at ${details.company}`,
          dueAt,
          notes: notesFromDetails(details),
        }),
      });
      onCreated(data.reminder, details);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the interview.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add an upcoming interview</DialogTitle>
          <DialogDescription>
            Saved as a reminder in your tracker. The brief details stay on this device (localStorage) and are mirrored
            into the reminder notes as JSON — nothing is sent anywhere.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="iv-company">Company *</Label>
              <Input id="iv-company" value={form.company} onChange={(e) => update({ company: e.target.value })} placeholder="e.g. Acme Corp" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="iv-role">Role *</Label>
              <Input id="iv-role" value={form.role} onChange={(e) => update({ role: e.target.value })} placeholder="e.g. Junior Developer" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="iv-when">Date &amp; time *</Label>
              <Input id="iv-when" type="datetime-local" value={form.when} onChange={(e) => update({ when: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="iv-format">Format</Label>
              <Select value={form.format} onValueChange={(value) => update({ format: value as FormState["format"] })}>
                <SelectTrigger id="iv-format" aria-label="Interview format">
                  <SelectValue placeholder="Video" />
                </SelectTrigger>
                <SelectContent>
                  {FORMAT_OPTIONS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f === "on-site" ? "On-site" : f === "video" ? "Video call" : "Phone call"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="iv-location">Location or video link</Label>
              <Input id="iv-location" value={form.location} onChange={(e) => update({ location: e.target.value })} placeholder="Office address or meeting link" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="iv-notes">Notes</Label>
              <Textarea id="iv-notes" value={form.notes} onChange={(e) => update({ notes: e.target.value })} placeholder="Who you are meeting, what to expect…" />
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <p>{error}</p>
            </Alert>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Add interview"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Day-prep brief
// ---------------------------------------------------------------------------

const CATEGORY_ORDER: Array<{ key: ChecklistItem["category"]; label: string }> = [
  { key: "documents", label: "Documents" },
  { key: "tech", label: "Tech" },
  { key: "logistics", label: "Logistics" },
  { key: "preparation", label: "Preparation" },
];

function ReviewSequence({ brief }: { brief: DayPrepBrief }) {
  return (
    <ol className="space-y-2 text-sm">
      {brief.review15Min.map((step) => (
        <li key={`${step.minutes}-${step.task}`} className="flex items-start gap-3">
          <Badge variant="warning" className="shrink-0 tabular-nums">
            {step.minutes} min
          </Badge>
          <p>{step.task}</p>
        </li>
      ))}
    </ol>
  );
}

function BriefPanel({
  reminder,
  details,
  brief,
  primaryResumeTitle,
  checkedIds,
  onToggleCheck,
  onSaveDetails,
  showReview,
  onToggleReview,
  within24h,
}: {
  reminder: ReminderRecord;
  details: InterviewDetails;
  brief: DayPrepBrief;
  primaryResumeTitle: string | null;
  checkedIds: Set<string>;
  onToggleCheck: (id: string) => void;
  onSaveDetails: (details: InterviewDetails) => Promise<void>;
  showReview: boolean;
  onToggleReview: () => void;
  within24h: boolean;
}) {
  const [draft, setDraft] = React.useState<InterviewDetails>(details);
  const [saving, setSaving] = React.useState(false);
  const [savedNote, setSavedNote] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDraft(details);
    setSavedNote(null);
    setSaveError(null);
  }, [details]);

  async function save() {
    setSaving(true);
    setSaveError(null);
    setSavedNote(null);
    try {
      await onSaveDetails(draft);
      setSavedNote("Saved to this device and to the reminder notes.");
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save the details.");
    } finally {
      setSaving(false);
    }
  }

  const filteredChecklist = brief.checklist.filter(
    (item) => item.appliesTo === "all" || (Array.isArray(item.appliesTo) && item.appliesTo.includes(details.format))
  );
  const checkedCount = filteredChecklist.filter((i) => checkedIds.has(i.id)).length;

  return (
    <div className="space-y-4">
      {/* Emergency 15-minute review */}
      {(within24h || showReview) && (
        <Card
          className={cn(
            "border-2",
            within24h ? "border-warning/60 bg-warning/5" : "border-primary/40 bg-primary/5"
          )}
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Timer className={cn("h-5 w-5", within24h ? "text-warning" : "text-primary")} aria-hidden="true" />
              Emergency 15-minute review
            </CardTitle>
            <CardDescription>
              {within24h
                ? "Your interview is within 24 hours. Run this sequence now — it is the highest-value use of your time."
                : "A focused 15-minute sequence — run it right before the interview."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ReviewSequence brief={brief} />
          </CardContent>
        </Card>
      )}

      {/* Header + actions */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle>
                {details.role || reminder.title} {details.company ? `at ${details.company}` : ""}
              </CardTitle>
              <CardDescription className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {formatDateTime(reminder.dueAt)} ({countdownLabel(reminder.dueAt)})
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {details.location || (details.format === "video" ? "[video link not set]" : "[location not set]")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  {details.format}
                </span>
              </CardDescription>
            </div>
            {!showReview && (
              <Button variant="outline" onClick={onToggleReview}>
                <Timer className="h-4 w-4" aria-hidden="true" />
                Emergency 15-minute review
              </Button>
            )}
            {showReview && !within24h && (
              <Button variant="ghost" onClick={onToggleReview}>
                Hide review
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Brief sections */}
      {brief.sections.map((section) => (
        <Card key={section.title}>
          <CardHeader>
            <CardTitle className="text-base">{section.title}</CardTitle>
          </CardHeader>
          <CardContent>
            {section.content.length > 0 ? (
              <ul className="space-y-1.5">
                {section.content.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {section.missing && (
              <p className="mt-2 flex items-start gap-2 text-sm text-warning">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{section.missing}</span>
              </p>
            )}
          </CardContent>
        </Card>
      ))}

      {/* Brief details editor */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Fill the gaps — paste your research</CardTitle>
          <CardDescription>
            Saved to this device and mirrored into the reminder notes as JSON. Nothing here is sent anywhere, and the
            brief honestly marks anything you leave empty as missing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="brief-overview">Company overview (paste)</Label>
              <Textarea
                id="brief-overview"
                value={draft.companyOverview}
                onChange={(e) => setDraft({ ...draft, companyOverview: e.target.value })}
                placeholder="What the company does, their products, one recent fact you can mention…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="brief-job">Job summary (paste)</Label>
              <Textarea
                id="brief-job"
                value={draft.jobSummary}
                onChange={(e) => setDraft({ ...draft, jobSummary: e.target.value })}
                placeholder="Top responsibilities and required skills from the posting…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="brief-topics">Technical topics to review (comma-separated)</Label>
              <Input
                id="brief-topics"
                value={draft.technicalTopics}
                onChange={(e) => setDraft({ ...draft, technicalTopics: e.target.value })}
                placeholder="e.g. JavaScript arrays, SQL joins, OOP basics"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => void save()} disabled={saving}>
                {saving ? "Saving…" : "Save brief details"}
              </Button>
              {savedNote && (
                <span className="inline-flex items-center gap-1 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {savedNote}
                </span>
              )}
              {saveError && (
                <span className="inline-flex items-center gap-1 text-xs text-destructive">
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {saveError}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Primary resume used in the brief:{" "}
              <strong>{primaryResumeTitle ?? "none set (the brief marks this as missing)"}</strong>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Checklist */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-primary" aria-hidden="true" />
            Day-of checklist
          </CardTitle>
          <CardDescription>
            Filtered for a <strong>{details.format}</strong> interview · {checkedCount}/{filteredChecklist.length} done ·
            checked state is saved per interview on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {CATEGORY_ORDER.map(({ key, label }) => {
              const items = filteredChecklist.filter((i) => i.category === key);
              if (items.length === 0) return null;
              return (
                <div key={key}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
                  <div className="mt-2 space-y-2">
                    {items.map((item) => (
                      // Radix Checkbox renders a <button>, so the text is a sibling
                      // click target (not a <label>) to avoid double-toggling.
                      <div key={item.id} className="flex items-start gap-2.5 text-sm">
                        <Checkbox
                          checked={checkedIds.has(item.id)}
                          onCheckedChange={() => onToggleCheck(item.id)}
                          aria-label={item.label}
                        />
                        <span
                          className={cn("cursor-pointer select-none", checkedIds.has(item.id) && "text-muted-foreground line-through")}
                          onClick={() => onToggleCheck(item.id)}
                        >
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* 15-minute review (always available) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
            15-minute review sequence
          </CardTitle>
          <CardDescription>Run this in order right before the interview — it totals 15 minutes.</CardDescription>
        </CardHeader>
        <CardContent>
          <ReviewSequence brief={brief} />
        </CardContent>
      </Card>

      {/* Disclaimer */}
      <Alert>
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-xs text-muted-foreground">{brief.disclaimer}</p>
        </div>
      </Alert>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Interview item
// ---------------------------------------------------------------------------

function InterviewItem({
  reminder,
  details,
  selected,
  busy,
  onSelect,
  onDone,
  onDismiss,
  onDelete,
}: {
  reminder: ReminderRecord;
  details: InterviewDetails;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onDone: () => void;
  onDismiss: () => void;
  onDelete: () => void;
}) {
  const FormatIcon = FORMAT_ICON[details.format] ?? Video;
  return (
    <div
      className={cn(
        "rounded-lg border p-3 transition-colors",
        selected ? "border-primary/60 bg-primary/5" : "bg-card hover:bg-accent/40"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <button type="button" className="min-w-0 flex-1 text-left" onClick={onSelect} aria-label={`Open day-of brief for ${reminder.title}`}>
          <p className="truncate text-sm font-medium">{details.company || reminder.title}</p>
          <p className="truncate text-xs text-muted-foreground">{details.role || "Interview"}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatDateTime(reminder.dueAt)}
            </span>
            <Badge variant={reminder.status === "pending" && reminder.dueAt >= Date.now() ? "info" : "optional"}>
              {countdownLabel(reminder.dueAt)}
            </Badge>
            <span className="inline-flex items-center gap-1">
              <FormatIcon className="h-3 w-3" aria-hidden="true" />
              {details.format}
            </span>
            <StatusBadge status={reminder.status} />
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="sm" disabled={busy} onClick={onDone} title="Mark done">
            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            Done
          </Button>
          <Button variant="ghost" size="sm" disabled={busy} onClick={onDismiss} title="Dismiss">
            <XCircle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            Dismiss
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={busy} onClick={onDelete} aria-label={`Delete ${reminder.title}`}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function InterviewDayView() {
  const [upcoming, setUpcoming] = React.useState<ReminderRecord[] | null>(null);
  const [allInterviews, setAllInterviews] = React.useState<ReminderRecord[]>([]);
  const [storedDetails, setStoredDetails] = React.useState<Record<string, InterviewDetails>>({});
  const [checklists, setChecklists] = React.useState<Record<string, string[]>>({});
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<number | null>(null);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [showReview, setShowReview] = React.useState(false);
  const [primaryResumeTitle, setPrimaryResumeTitle] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [upcomingData, allData] = await Promise.all([
        fetchJson<{ reminders: ReminderRecord[] }>("/api/reminders?upcoming=1"),
        fetchJson<{ reminders: ReminderRecord[] }>("/api/reminders?type=interview"),
      ]);
      setUpcoming(upcomingData.reminders.filter((r) => r.type === "interview"));
      setAllInterviews(allData.reminders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your reminders.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setStoredDetails(loadJson<Record<string, InterviewDetails>>(BRIEFS_KEY, {}));
    setChecklists(loadJson<Record<string, string[]>>(CHECKLISTS_KEY, {}));
    void load();
    // Primary resume title for the brief — optional; an API failure just
    // leaves it null so the brief honestly says "no resume recorded".
    void (async () => {
      try {
        const data = await fetchJson<{ resumes: Array<{ title: string; isPrimary: boolean }> }>("/api/resumes");
        const primary = data.resumes.find((r) => r.isPrimary);
        setPrimaryResumeTitle(primary ? primary.title : null);
      } catch {
        setPrimaryResumeTitle(null);
      }
    })();
  }, [load]);

  const upcomingIds = React.useMemo(() => new Set((upcoming ?? []).map((r) => r.id)), [upcoming]);
  const later = React.useMemo(() => allInterviews.filter((r) => !upcomingIds.has(r.id)), [allInterviews, upcomingIds]);

  const selected = React.useMemo(
    () => allInterviews.find((r) => r.id === selectedId) ?? null,
    [allInterviews, selectedId]
  );
  const selectedDetails = React.useMemo(
    () => (selected ? detailsFor(selected, storedDetails) : null),
    [selected, storedDetails]
  );

  const brief: DayPrepBrief | null = React.useMemo(() => {
    if (!selected || !selectedDetails) return null;
    const input: BriefInput = {
      companyName: selectedDetails.company || selected.title,
      roleTitle: selectedDetails.role,
      scheduledAt: selected.dueAt,
      location: selectedDetails.location || null,
      format: selectedDetails.format,
      companyOverview: selectedDetails.companyOverview || null,
      jobSummary: selectedDetails.jobSummary || null,
      resumeTitle: primaryResumeTitle,
      technicalTopics: selectedDetails.technicalTopics
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      practicedQuestionTexts: [], // no practiced answers are linked to interviews — shown honestly as "not practiced"
      salaryNote: null,
    };
    return buildDayPrep(input);
  }, [selected, selectedDetails, primaryResumeTitle]);

  const within24h = React.useMemo(() => {
    if (!selected) return false;
    const diff = selected.dueAt - Date.now();
    return diff >= 0 && diff <= 24 * 3_600_000;
  }, [selected]);

  // ---- Mutations ----------------------------------------------------------

  async function patchReminder(id: number, patch: Record<string, unknown>) {
    setBusyId(id);
    setActionError(null);
    try {
      await fetchJson<{ reminder: ReminderRecord }>(`/api/reminders?id=${id}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(patch),
      });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update the reminder.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteReminder(reminder: ReminderRecord) {
    const ok = window.confirm(
      `Delete "${reminder.title}"? This permanently removes the reminder and cannot be undone.`
    );
    if (!ok) return;
    setBusyId(reminder.id);
    setActionError(null);
    try {
      await fetchJson<{ deleted: boolean }>(`/api/reminders?id=${reminder.id}`, { method: "DELETE" });
      if (selectedId === reminder.id) setSelectedId(null);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete the reminder.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveDetails(details: InterviewDetails) {
    if (!selected) return;
    applyDetails(setStoredDetails, selected.id, details);
    // Mirror to the reminder notes as JSON so a cleared localStorage does not
    // lose the brief. On failure the on-device copy still exists — say so.
    try {
      await fetchJson<{ reminder: ReminderRecord }>(`/api/reminders?id=${selected.id}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ notes: notesFromDetails(details) }),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`Saved on this device, but copying to the reminder notes failed: ${message}`);
    }
  }

  function toggleCheck(itemId: string) {
    if (!selected) return;
    setChecklists((prev) => {
      const current = new Set(prev[String(selected.id)] ?? []);
      if (current.has(itemId)) current.delete(itemId);
      else current.add(itemId);
      const next = { ...prev, [selected.id]: Array.from(current) };
      saveJson(CHECKLISTS_KEY, next);
      return next;
    });
  }

  // ---- Render -------------------------------------------------------------

  const checkedIds = React.useMemo(
    () => new Set(selected ? (checklists[String(selected.id)] ?? []) : []),
    [checklists, selected]
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Interview Day</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schedule upcoming interviews and get an honest day-of brief: every missing piece is listed as a to-do, the
            checklist matches your interview format, and the 15-minute review is ready when you need it.
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add interview
        </Button>
      </div>

      {actionError && (
        <Alert variant="destructive" className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <p>{actionError}</p>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline"
              aria-label="Dismiss error"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      )}

      {loading && upcoming === null ? (
        <div className="mt-6 space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : error ? (
        <Card className="mt-6 p-8 text-center">
          <AlertTriangle className="mx-auto h-6 w-6 text-destructive" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">Could not load your interviews</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <Button className="mt-4" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </Card>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Interview lists */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                  Next 7 days
                </CardTitle>
                <CardDescription>From your reminders due within 7 days.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {(upcoming ?? []).length === 0 ? (
                  <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
                    Nothing due in the next 7 days.
                  </p>
                ) : (
                  (upcoming ?? []).map((r) => (
                    <InterviewItem
                      key={r.id}
                      reminder={r}
                      details={detailsFor(r, storedDetails)}
                      selected={selectedId === r.id}
                      busy={busyId === r.id}
                      onSelect={() => {
                        setSelectedId(r.id);
                        setShowReview(false);
                      }}
                      onDone={() => void patchReminder(r.id, { status: "done" })}
                      onDismiss={() => void patchReminder(r.id, { status: "dismissed" })}
                      onDelete={() => void deleteReminder(r)}
                    />
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
                  All interviews
                </CardTitle>
                <CardDescription>Everything you scheduled — including later and past ones.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {allInterviews.length === 0 ? (
                  <div className="rounded-md border border-dashed p-6 text-center">
                    <CalendarClock className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium">No interviews scheduled yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add your upcoming interview and this page builds your day-of brief.
                    </p>
                    <Button className="mt-4" variant="outline" onClick={() => setDialogOpen(true)}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Add interview
                    </Button>
                  </div>
                ) : (
                  allInterviews.map((r) => (
                    <InterviewItem
                      key={r.id}
                      reminder={r}
                      details={detailsFor(r, storedDetails)}
                      selected={selectedId === r.id}
                      busy={busyId === r.id}
                      onSelect={() => {
                        setSelectedId(r.id);
                        setShowReview(false);
                      }}
                      onDone={() => void patchReminder(r.id, { status: "done" })}
                      onDismiss={() => void patchReminder(r.id, { status: "dismissed" })}
                      onDelete={() => void deleteReminder(r)}
                    />
                  ))
                )}
                {later.length === 0 && allInterviews.length > 0 && (
                  <p className="text-xs text-muted-foreground">All interviews are in the next 7 days.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Brief */}
          <div className="lg:col-span-3">
            {selected && selectedDetails && brief ? (
              <BriefPanel
                reminder={selected}
                details={selectedDetails}
                brief={brief}
                primaryResumeTitle={primaryResumeTitle}
                checkedIds={checkedIds}
                onToggleCheck={toggleCheck}
                onSaveDetails={saveDetails}
                showReview={showReview}
                onToggleReview={() => setShowReview((v) => !v)}
                within24h={within24h}
              />
            ) : (
              <Card className="p-10 text-center">
                <FileText className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium">Select an interview to build your day-of brief</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  The brief compiles your research, resume, checklist and the emergency 15-minute review. Anything you
                  have not filled in is listed as a to-do — never guessed.
                </p>
              </Card>
            )}
          </div>
        </div>
      )}

      <AddInterviewDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={(reminder, details) => {
          applyDetails(setStoredDetails, reminder.id, details);
          setSelectedId(reminder.id);
          void load();
        }}
      />
    </div>
  );
}

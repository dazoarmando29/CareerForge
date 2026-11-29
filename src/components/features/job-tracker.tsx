"use client";

/**
 * Job Application Tracker (PROJECT_SPEC §20) — table, Kanban and calendar
 * views, custom labels, search/filters, CSV export link, follow-up & interview
 * reminders, duplicate warnings, archive, and pipeline analytics. All data
 * comes from the real /api/applications endpoints; every number shown is
 * computed from records.
 */
import * as React from "react";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from "lucide-react";

import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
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
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import {
  addMonths,
  buildMonthGrid,
  companyInitials,
  itemsByDay,
  type CalendarItem,
} from "@/lib/jobs/calendar";
import {
  analyzeDropOff,
  buildFunnel,
  findDuplicates,
  type ApplicationLike,
} from "@/lib/jobs/tracker";
import { cn, daysUntil, formatDate, relativeDays, truncate } from "@/lib/utils";
import { JOB_STATUSES, jobApplicationInputSchema, type JobStatus } from "@/types/job";

// ---------------------------------------------------------------------------
// Types & helpers
// ---------------------------------------------------------------------------

/** Drizzle row shape of `jobApplication` as returned by the API. */
export interface JobApplicationRecord {
  id: number;
  companyName: string;
  jobTitle: string;
  postingUrl: string | null;
  jobPostingId: number | null;
  appliedAt: number | null;
  contactName: string | null;
  contactEmail: string | null;
  resumeVersionLabel: string | null;
  resumeId: number | null;
  coverLetter: string | null;
  salaryRange: string | null;
  workArrangement: string | null;
  status: string;
  interviewAt: number | null;
  followUpAt: number | null;
  notes: string | null;
  feedback: string | null;
  rejectionReason: string | null;
  /** User-defined tags — stored as JSON text, parsed to an array by the API. */
  labels: string[];
  archivedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

interface ApiListResponse {
  applications: JobApplicationRecord[];
}
interface ApiItemResponse {
  application: JobApplicationRecord;
}
interface ApiCreateResponse {
  created: boolean;
  application: JobApplicationRecord;
  duplicateWarning?: string;
}

const JSON_HEADERS = { "Content-Type": "application/json" };
const WORK_ARRANGEMENTS = ["On-site", "Hybrid", "Remote", "Flexible"] as const;
/** Radix Select items cannot use an empty value — "unspecified" maps to null. */
const UNSET = "unspecified";
const TERMINAL_STATUSES = ["Rejected", "Withdrawn", "Offer Received"];

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON body (e.g. a proxy error page) — handled by the status check below.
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

/** Status badge colors: cool blues mid-pipeline, green for offer, red for rejected. */
const STATUS_BADGE: Record<string, BadgeProps["variant"]> = {
  Interested: "secondary",
  "Preparing Application": "info",
  Applied: "default",
  "Recruiter Screening": "info",
  "Assessment Scheduled": "recommended",
  "Technical Interview": "recommended",
  "Final Interview": "warning",
  "Waiting for Response": "optional",
  "Offer Received": "success",
  Rejected: "critical",
  Withdrawn: "optional",
};

function isOverdue(app: JobApplicationRecord): boolean {
  return Boolean(app.followUpAt && app.followUpAt < Date.now() && !TERMINAL_STATUSES.includes(app.status));
}

/** Date input value (YYYY-MM-DD, local) from a unix-ms timestamp. */
function toDateInput(ts: number | null): string {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Unix ms from a date input value; empty → null. */
function fromDateInput(value: string): number | null {
  if (!value) return null;
  const ts = new Date(value).getTime();
  return Number.isNaN(ts) ? null : ts;
}

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: string }) {
  return <Badge variant={STATUS_BADGE[status] ?? "outline"}>{status}</Badge>;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

function FollowUpChip({ app }: { app: JobApplicationRecord }) {
  if (!app.followUpAt) return null;
  const overdue = isOverdue(app);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
        overdue ? "bg-warning/15 text-warning" : "bg-muted text-muted-foreground"
      )}
    >
      <Clock className="h-3 w-3" aria-hidden="true" />
      {overdue ? `Overdue · ${relativeDays(app.followUpAt)}` : `Follow up ${relativeDays(app.followUpAt)}`}
    </span>
  );
}

function InterviewChip({ app }: { app: JobApplicationRecord }) {
  const days = daysUntil(app.interviewAt);
  if (days === null || days < 0 || days > 7) return null;
  return (
    <Badge variant="info" className="mt-0.5">
      {days === 0 ? "Interview today" : `Interview in ${days} day${days === 1 ? "" : "s"}`}
    </Badge>
  );
}

/** User-defined tag chips (custom labels) shown on table rows and Kanban cards. */
function LabelChips({ labels }: { labels: string[] }) {
  if (!labels || labels.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {labels.map((label) => (
        <span
          key={label}
          title={label}
          className="inline-flex max-w-[10rem] items-center truncate rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
        >
          {label}
        </span>
      ))}
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: typeof ClipboardList;
  label: string;
  value: number;
  hint: string;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          <p
            className={cn(
              "mt-1 text-2xl font-semibold tabular-nums",
              tone === "warning" && "text-warning",
              tone === "success" && "text-success"
            )}
          >
            {value}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        </div>
        <Icon
          className={cn(
            "h-4 w-4 shrink-0",
            tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-primary"
          )}
          aria-hidden="true"
        />
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Create / edit dialog
// ---------------------------------------------------------------------------

/**
 * Chip input for custom labels: type + Enter (or "Add") appends a chip.
 * Enforces max 10 labels of ≤40 characters each; duplicates are ignored.
 */
function LabelChipInput({
  id,
  labels,
  onChange,
}: {
  id: string;
  labels: string[];
  onChange: (labels: string[]) => void;
}) {
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  function addLabel() {
    const value = draft.trim();
    if (!value) return;
    if (value.length > 40) {
      setError("Each label must be 40 characters or fewer.");
      return;
    }
    if (labels.length >= 10) {
      setError("You can add up to 10 labels.");
      return;
    }
    setDraft("");
    setError(null);
    if (labels.some((l) => l.toLowerCase() === value.toLowerCase())) return;
    onChange([...labels, value]);
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addLabel();
            }
          }}
          placeholder="Type a label and press Enter"
          maxLength={40}
          aria-describedby={`${id}-hint`}
        />
        <Button type="button" variant="outline" onClick={addLabel} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
      {labels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {labels.map((label) => (
            <span
              key={label}
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground"
            >
              {label}
              <button
                type="button"
                aria-label={`Remove label ${label}`}
                className="rounded-full p-0.5 hover:bg-accent"
                onClick={() => onChange(labels.filter((l) => l !== label))}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {labels.length}/10 labels · each up to 40 characters.
      </p>
      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
}

interface FormState {
  companyName: string;
  jobTitle: string;
  postingUrl: string;
  appliedAt: string;
  contactName: string;
  contactEmail: string;
  salaryRange: string;
  workArrangement: string;
  status: JobStatus;
  interviewAt: string;
  followUpAt: string;
  resumeVersionLabel: string;
  notes: string;
  feedback: string;
  rejectionReason: string;
  labels: string[];
}

function emptyForm(): FormState {
  return {
    companyName: "",
    jobTitle: "",
    postingUrl: "",
    appliedAt: "",
    contactName: "",
    contactEmail: "",
    salaryRange: "",
    workArrangement: UNSET,
    status: "Interested",
    interviewAt: "",
    followUpAt: "",
    resumeVersionLabel: "",
    notes: "",
    feedback: "",
    rejectionReason: "",
    labels: [],
  };
}

function formFromRecord(app: JobApplicationRecord): FormState {
  return {
    companyName: app.companyName,
    jobTitle: app.jobTitle,
    postingUrl: app.postingUrl ?? "",
    appliedAt: toDateInput(app.appliedAt),
    contactName: app.contactName ?? "",
    contactEmail: app.contactEmail ?? "",
    salaryRange: app.salaryRange ?? "",
    workArrangement: app.workArrangement ?? UNSET,
    status: (JOB_STATUSES as readonly string[]).includes(app.status) ? (app.status as JobStatus) : "Interested",
    interviewAt: toDateInput(app.interviewAt),
    followUpAt: toDateInput(app.followUpAt),
    resumeVersionLabel: app.resumeVersionLabel ?? "",
    notes: app.notes ?? "",
    feedback: app.feedback ?? "",
    rejectionReason: app.rejectionReason ?? "",
    labels: Array.isArray(app.labels) ? [...app.labels] : [],
  };
}

function buildPayload(form: FormState) {
  return {
    companyName: form.companyName.trim(),
    jobTitle: form.jobTitle.trim(),
    postingUrl: form.postingUrl.trim(),
    appliedAt: fromDateInput(form.appliedAt),
    contactName: form.contactName.trim() || null,
    contactEmail: form.contactEmail.trim(),
    salaryRange: form.salaryRange.trim() || null,
    workArrangement: form.workArrangement === UNSET ? null : form.workArrangement,
    status: form.status,
    interviewAt: fromDateInput(form.interviewAt),
    followUpAt: fromDateInput(form.followUpAt),
    resumeVersionLabel: form.resumeVersionLabel.trim() || null,
    notes: form.notes.trim() || null,
    feedback: form.feedback.trim() || null,
    rejectionReason: form.rejectionReason.trim() || null,
    labels: form.labels.map((label) => label.trim()).filter((label) => label.length > 0),
  };
}

function ApplicationFormDialog({
  open,
  onOpenChange,
  editing,
  existing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: JobApplicationRecord | null;
  existing: JobApplicationRecord[];
  onSaved: (result: { application: JobApplicationRecord; duplicateWarning?: string }) => void;
}) {
  const [form, setForm] = React.useState<FormState>(emptyForm);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setForm(editing ? formFromRecord(editing) : emptyForm());
      setFieldErrors({});
      setFormError(null);
      setSaving(false);
    }
  }, [open, editing]);

  const update = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  // Non-blocking duplicate hint while typing (same normalizer as the API).
  const duplicateMatches: ApplicationLike[] = React.useMemo(() => {
    const company = form.companyName.trim();
    const title = form.jobTitle.trim();
    if (!company || !title) return [];
    return findDuplicates(existing, { companyName: company, jobTitle: title }).filter(
      (d) => d.id !== editing?.id
    );
  }, [form.companyName, form.jobTitle, existing, editing]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const payload = buildPayload(form);
    const parsed = jobApplicationInputSchema.safeParse(payload);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fields[key]) fields[key] = issue.message;
      }
      setFieldErrors(fields);
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setFieldErrors({});
    setSaving(true);
    try {
      const data = editing
        ? await fetchJson<ApiItemResponse>(`/api/applications/${editing.id}`, {
            method: "PATCH",
            headers: JSON_HEADERS,
            body: JSON.stringify(payload),
          })
        : await fetchJson<ApiCreateResponse>("/api/applications", {
            method: "POST",
            headers: JSON_HEADERS,
            body: JSON.stringify(payload),
          });
      const d = data as { application: ApiItemResponse["application"]; duplicateWarning?: string };
      onSaved({
        application: d.application,
        duplicateWarning: typeof d.duplicateWarning === "string" ? d.duplicateWarning : undefined,
      });
      onOpenChange(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save the application.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit application" : "New application"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update the details for this application. Dates are stored exactly as entered."
              : "Add a job you are tracking. Only company and role are required — you can fill in the rest later."}
          </DialogDescription>
        </DialogHeader>

        {duplicateMatches.length > 0 && (
          <Alert variant="warning">
            <p className="font-medium">Possible duplicate application</p>
            <ul className="mt-1 list-disc pl-4 text-xs">
              {duplicateMatches.slice(0, 3).map((d) => (
                <li key={d.id}>
                  {d.jobTitle} at {d.companyName} — {d.status} (applied {formatDate(d.appliedAt ?? d.createdAt)})
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-muted-foreground">
              You can still save — the tracker keeps every application you add.
            </p>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <p className="section-title">Role</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="field-companyName">Company name *</Label>
              <Input
                id="field-companyName"
                value={form.companyName}
                onChange={(e) => update({ companyName: e.target.value })}
                aria-invalid={Boolean(fieldErrors.companyName)}
                aria-describedby={fieldErrors.companyName ? "err-companyName" : undefined}
                placeholder="e.g. Acme Corp"
              />
              <FieldError id="err-companyName" message={fieldErrors.companyName} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-jobTitle">Job title *</Label>
              <Input
                id="field-jobTitle"
                value={form.jobTitle}
                onChange={(e) => update({ jobTitle: e.target.value })}
                aria-invalid={Boolean(fieldErrors.jobTitle)}
                aria-describedby={fieldErrors.jobTitle ? "err-jobTitle" : undefined}
                placeholder="e.g. Frontend Developer"
              />
              <FieldError id="err-jobTitle" message={fieldErrors.jobTitle} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-postingUrl">Posting URL</Label>
              <Input
                id="field-postingUrl"
                type="url"
                value={form.postingUrl}
                onChange={(e) => update({ postingUrl: e.target.value })}
                aria-invalid={Boolean(fieldErrors.postingUrl)}
                aria-describedby={fieldErrors.postingUrl ? "err-postingUrl" : undefined}
                placeholder="https://…"
              />
              <FieldError id="err-postingUrl" message={fieldErrors.postingUrl} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-salaryRange">Salary range</Label>
              <Input
                id="field-salaryRange"
                value={form.salaryRange}
                onChange={(e) => update({ salaryRange: e.target.value })}
                aria-invalid={Boolean(fieldErrors.salaryRange)}
                aria-describedby={fieldErrors.salaryRange ? "err-salaryRange" : undefined}
                placeholder="e.g. ₱40,000–₱60,000 / month"
              />
              <FieldError id="err-salaryRange" message={fieldErrors.salaryRange} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-workArrangement">Work arrangement</Label>
              <Select
                value={form.workArrangement}
                onValueChange={(value) => update({ workArrangement: value })}
              >
                <SelectTrigger id="field-workArrangement" aria-label="Work arrangement">
                  <SelectValue placeholder="Not specified" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNSET}>Not specified</SelectItem>
                  {WORK_ARRANGEMENTS.map((arrangement) => (
                    <SelectItem key={arrangement} value={arrangement}>
                      {arrangement}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-status">Status</Label>
              <Select value={form.status} onValueChange={(value) => update({ status: value as JobStatus })}>
                <SelectTrigger id="field-status" aria-label="Application status">
                  <SelectValue placeholder="Interested" />
                </SelectTrigger>
                <SelectContent>
                  {JOB_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <p className="section-title">Dates</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="field-appliedAt">Applied on</Label>
              <Input
                id="field-appliedAt"
                type="date"
                value={form.appliedAt}
                onChange={(e) => update({ appliedAt: e.target.value })}
                aria-invalid={Boolean(fieldErrors.appliedAt)}
                aria-describedby={fieldErrors.appliedAt ? "err-appliedAt" : undefined}
              />
              <FieldError id="err-appliedAt" message={fieldErrors.appliedAt} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-interviewAt">Interview date</Label>
              <Input
                id="field-interviewAt"
                type="date"
                value={form.interviewAt}
                onChange={(e) => update({ interviewAt: e.target.value })}
                aria-invalid={Boolean(fieldErrors.interviewAt)}
                aria-describedby={fieldErrors.interviewAt ? "err-interviewAt" : undefined}
              />
              <FieldError id="err-interviewAt" message={fieldErrors.interviewAt} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-followUpAt">Follow-up date</Label>
              <Input
                id="field-followUpAt"
                type="date"
                value={form.followUpAt}
                onChange={(e) => update({ followUpAt: e.target.value })}
                aria-invalid={Boolean(fieldErrors.followUpAt)}
                aria-describedby={fieldErrors.followUpAt ? "err-followUpAt" : undefined}
              />
              <FieldError id="err-followUpAt" message={fieldErrors.followUpAt} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="field-labels">
              {"Custom labels (e.g. 'dream job', 'referral', 'urgent')"}
            </Label>
            <LabelChipInput
              id="field-labels"
              labels={form.labels}
              onChange={(labels) => update({ labels })}
            />
            <FieldError id="err-labels" message={fieldErrors.labels} />
          </div>

          <p className="section-title">Contact &amp; documents</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="field-contactName">Contact name</Label>
              <Input
                id="field-contactName"
                value={form.contactName}
                onChange={(e) => update({ contactName: e.target.value })}
                aria-invalid={Boolean(fieldErrors.contactName)}
                aria-describedby={fieldErrors.contactName ? "err-contactName" : undefined}
                placeholder="Recruiter or hiring manager"
              />
              <FieldError id="err-contactName" message={fieldErrors.contactName} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-contactEmail">Contact email</Label>
              <Input
                id="field-contactEmail"
                type="email"
                value={form.contactEmail}
                onChange={(e) => update({ contactEmail: e.target.value })}
                aria-invalid={Boolean(fieldErrors.contactEmail)}
                aria-describedby={fieldErrors.contactEmail ? "err-contactEmail" : undefined}
                placeholder="name@company.com"
              />
              <FieldError id="err-contactEmail" message={fieldErrors.contactEmail} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="field-resumeVersionLabel">Resume version used</Label>
              <Input
                id="field-resumeVersionLabel"
                value={form.resumeVersionLabel}
                onChange={(e) => update({ resumeVersionLabel: e.target.value })}
                aria-invalid={Boolean(fieldErrors.resumeVersionLabel)}
                aria-describedby={fieldErrors.resumeVersionLabel ? "err-resumeVersionLabel" : undefined}
                placeholder="e.g. Frontend v2 — Nov 2026"
              />
              <FieldError id="err-resumeVersionLabel" message={fieldErrors.resumeVersionLabel} />
            </div>
          </div>

          <p className="section-title">Notes &amp; outcome</p>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="field-notes">Notes</Label>
              <Textarea
                id="field-notes"
                value={form.notes}
                onChange={(e) => update({ notes: e.target.value })}
                aria-invalid={Boolean(fieldErrors.notes)}
                aria-describedby={fieldErrors.notes ? "err-notes" : undefined}
                placeholder="What you submitted, who you talked to, next steps…"
              />
              <FieldError id="err-notes" message={fieldErrors.notes} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-feedback">Feedback received</Label>
              <Textarea
                id="field-feedback"
                value={form.feedback}
                onChange={(e) => update({ feedback: e.target.value })}
                aria-invalid={Boolean(fieldErrors.feedback)}
                aria-describedby={fieldErrors.feedback ? "err-feedback" : undefined}
                placeholder="Any feedback from the recruiter or interviewers"
              />
              <FieldError id="err-feedback" message={fieldErrors.feedback} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="field-rejectionReason">Rejection reason</Label>
              <Textarea
                id="field-rejectionReason"
                value={form.rejectionReason}
                onChange={(e) => update({ rejectionReason: e.target.value })}
                aria-invalid={Boolean(fieldErrors.rejectionReason)}
                aria-describedby={fieldErrors.rejectionReason ? "err-rejectionReason" : undefined}
                placeholder="If rejected — the stated reason, if any"
              />
              <FieldError id="err-rejectionReason" message={fieldErrors.rejectionReason} />
            </div>
          </div>

          {formError && (
            <Alert variant="destructive">
              <p>{formError}</p>
            </Alert>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Add application"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Calendar view
// ---------------------------------------------------------------------------

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const KIND_LABEL: Record<CalendarItem["kind"], string> = {
  interview: "Interview",
  "follow-up": "Follow-up",
  applied: "Applied",
};

/** Compact chip shown inside a calendar day cell (company initials + role). */
function CalendarChip({ item }: { item: CalendarItem }) {
  return (
    <span
      title={`${KIND_LABEL[item.kind]} — ${item.jobTitle} at ${item.companyName}`}
      className={cn(
        "block w-full truncate rounded px-1 py-0.5 text-left text-[10px] font-medium leading-tight",
        item.kind === "interview"
          ? "bg-primary/10 text-primary"
          : item.kind === "follow-up"
            ? "bg-warning/15 text-warning"
            : "bg-muted text-muted-foreground"
      )}
    >
      {companyInitials(item.companyName)} · {truncate(item.jobTitle, 16)}
    </span>
  );
}

/**
 * Month grid (Monday–Sunday) with ‹ month year › navigation. Day cells show
 * chips for interviews (blue), follow-ups (amber) and application dates
 * (muted); today is highlighted. Clicking a day with items opens the edit
 * dialog for the first item of that day. Empty months stay navigable and
 * show a short note under the grid.
 */
function CalendarView({
  apps,
  onOpenApp,
}: {
  apps: JobApplicationRecord[];
  onOpenApp: (app: JobApplicationRecord) => void;
}) {
  const [today] = React.useState(() => new Date());
  const [cursor, setCursor] = React.useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth() + 1,
  }));

  const weeks = React.useMemo(
    () => buildMonthGrid(cursor.year, cursor.month, today),
    [cursor.year, cursor.month, today]
  );
  const byDay = React.useMemo(
    () => itemsByDay(apps, cursor.year, cursor.month),
    [apps, cursor.year, cursor.month]
  );
  const appById = React.useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps]);
  const monthTotal = React.useMemo(() => {
    let total = 0;
    for (const items of byDay.values()) total += items.length;
    return total;
  }, [byDay]);

  const monthLabel = new Date(cursor.year, cursor.month - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  function openFirst(items: CalendarItem[]) {
    const app = appById.get(items[0].id);
    if (app) onOpenApp(app);
  }

  return (
    <Card>
      <CardContent className="p-4">
        {/* Month navigation */}
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={() => setCursor((c) => addMonths(c.year, c.month, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h3 className="text-sm font-semibold" aria-live="polite">
            {monthLabel}
          </h3>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={() => setCursor((c) => addMonths(c.year, c.month, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Weekday header + month grid (1px lines via gap-px over bg-border) */}
        <div className="mt-3 overflow-hidden rounded-lg border">
          <div className="grid grid-cols-7 gap-px border-b bg-border">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="bg-muted/50 py-1.5 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground"
              >
                {label}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-px bg-border">
            {weeks.map((week) => (
              <div key={week[0].key} className="grid grid-cols-7 gap-px">
                {week.map((day) => {
                  const items = byDay.get(day.key) ?? [];
                  const dayNumber = (
                    <span
                      className={cn(
                        "mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums",
                        day.isToday
                          ? "bg-primary font-semibold text-primary-foreground"
                          : day.inMonth
                            ? "text-foreground"
                            : "text-muted-foreground/50"
                      )}
                    >
                      {day.day}
                    </span>
                  );
                  const cellClass = cn("min-h-[5.25rem] p-1", day.inMonth ? "bg-card" : "bg-muted/30");
                  if (items.length === 0) {
                    return (
                      <div key={day.key} className={cellClass}>
                        {dayNumber}
                      </div>
                    );
                  }
                  return (
                    <button
                      key={day.key}
                      type="button"
                      className={cn(
                        cellClass,
                        "w-full text-left hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      )}
                      onClick={() => openFirst(items)}
                      aria-label={`${formatDate(day.date)} — ${items
                        .map((item) => `${KIND_LABEL[item.kind]}: ${item.jobTitle} at ${item.companyName}`)
                        .join("; ")}. Opens the first item of the day.`}
                    >
                      {dayNumber}
                      <div className="mt-1 flex flex-col gap-0.5">
                        {items.map((item, idx) => (
                          <CalendarChip key={`${item.id}-${item.kind}-${idx}`} item={item} />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Legend + empty-month note */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-primary/80" aria-hidden="true" />
            Interview
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-warning" aria-hidden="true" />
            Follow-up
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-muted" aria-hidden="true" />
            Application date
          </span>
        </div>
        {monthTotal === 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            No interviews, follow-ups or application dates in {monthLabel}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function JobTrackerView() {
  const [activeApps, setActiveApps] = React.useState<JobApplicationRecord[] | null>(null);
  const [archivedApps, setArchivedApps] = React.useState<JobApplicationRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [labelFilters, setLabelFilters] = React.useState<string[]>([]);
  const [showArchived, setShowArchived] = React.useState(false);
  const [view, setView] = React.useState<"table" | "kanban" | "calendar">("table");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<JobApplicationRecord | null>(null);
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [active, archived] = await Promise.all([
        fetchJson<ApiListResponse>("/api/applications"),
        fetchJson<ApiListResponse>("/api/applications?archived=1"),
      ]);
      setActiveApps(active.applications);
      setArchivedApps(archived.applications);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const allApps = React.useMemo(
    () => [...(activeApps ?? []), ...archivedApps],
    [activeApps, archivedApps]
  );

  // ---- Derived data -------------------------------------------------------
  const activeList = activeApps ?? [];
  const source = (showArchived ? archivedApps : activeList).filter((a) =>
    showArchived ? Boolean(a.archivedAt) : !a.archivedAt
  );
  const q = query.trim().toLowerCase();
  const filtered = source.filter((a) => {
    if (statusFilter !== "all" && a.status !== statusFilter) return false;
    // Label filter: show applications carrying any of the selected labels.
    if (labelFilters.length > 0 && !(a.labels ?? []).some((l) => labelFilters.includes(l))) return false;
    if (!q) return true;
    return a.companyName.toLowerCase().includes(q) || a.jobTitle.toLowerCase().includes(q);
  });
  // Distinct labels across the current source (active or archived list).
  const allLabels = Array.from(new Set(source.flatMap((a) => a.labels ?? []))).sort((x, y) =>
    x.localeCompare(y)
  );

  const now = Date.now();
  const stats = {
    total: activeList.length,
    interviews: activeList.filter((a) => a.interviewAt && a.interviewAt >= now).length,
    offers: activeList.filter((a) => a.status === "Offer Received").length,
    overdue: activeList.filter(isOverdue).length,
  };
  const funnel = React.useMemo(() => buildFunnel(allApps), [allApps]);
  const insights = React.useMemo(() => analyzeDropOff(activeList), [activeList]);

  // ---- Mutations ----------------------------------------------------------

  function replaceApplication(updated: JobApplicationRecord) {
    const swap = (list: JobApplicationRecord[]) => list.map((a) => (a.id === updated.id ? updated : a));
    setActiveApps((prev) => (prev ? swap(prev) : prev));
    setArchivedApps((prev) => swap(prev));
  }

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(app: JobApplicationRecord) {
    setEditing(app);
    setDialogOpen(true);
  }

  async function moveStatus(app: JobApplicationRecord, direction: -1 | 1) {
    const idx = (JOB_STATUSES as readonly string[]).indexOf(app.status);
    if (idx === -1) return;
    const next = JOB_STATUSES[idx + direction];
    if (!next) return;
    setBusyId(app.id);
    setActionError(null);
    try {
      const data = await fetchJson<ApiItemResponse>(`/api/applications/${app.id}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ status: next }),
      });
      replaceApplication(data.application);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update the status.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleArchive(app: JobApplicationRecord) {
    setBusyId(app.id);
    setActionError(null);
    try {
      await fetchJson<ApiItemResponse>(`/api/applications/${app.id}/archive`, { method: "POST" });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update the archive state.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeApplication(app: JobApplicationRecord) {
    const ok = window.confirm(
      `Delete the application for "${app.jobTitle}" at ${app.companyName}? This permanently removes it and cannot be undone.`
    );
    if (!ok) return;
    setBusyId(app.id);
    setActionError(null);
    try {
      await fetchJson<{ deleted: boolean }>(`/api/applications/${app.id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete the application.");
    } finally {
      setBusyId(null);
    }
  }

  // ---- Render -------------------------------------------------------------

  const hasFilters = q.length > 0 || statusFilter !== "all" || labelFilters.length > 0;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Job Application Tracker</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track every application from first interest to offer — follow-ups, interviews and pipeline
            insights in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New application
          </Button>
          <a href="/api/applications/export" className={buttonVariants({ variant: "outline" })}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </a>
        </div>
      </div>

      {notice && (
        <Alert variant="warning" className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <p>{notice}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline"
              aria-label="Dismiss warning"
            >
              Dismiss
            </button>
          </div>
        </Alert>
      )}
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

      {loading && !activeApps ? (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-10 w-full max-w-xl" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : error ? (
        <Card className="mt-6 p-8 text-center">
          <AlertTriangle className="mx-auto h-6 w-6 text-destructive" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium">Could not load your applications</p>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <Button className="mt-4" variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </Card>
      ) : (
        <Tabs
          value={view}
          onValueChange={(value) => setView(value === "kanban" || value === "calendar" ? value : "table")}
          className="mt-6"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search + filters */}
            <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search company or role…"
                  aria-label="Search applications by company or role"
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="sm:w-56" aria-label="Filter by status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {JOB_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {allLabels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by labels">
                  {allLabels.map((label) => {
                    const active = labelFilters.includes(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={active}
                        title={active ? `Remove label filter: ${label}` : `Filter by label: ${label}`}
                        onClick={() =>
                          setLabelFilters((prev) =>
                            active ? prev.filter((l) => l !== label) : [...prev, label]
                          )
                        }
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                  {labelFilters.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setLabelFilters([])}
                      className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline"
                    >
                      Clear labels
                    </button>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2">
                <Switch
                  id="show-archived"
                  checked={showArchived}
                  onCheckedChange={setShowArchived}
                  aria-label="Show archived applications"
                />
                <Label htmlFor="show-archived" className="text-muted-foreground">
                  Show archived
                </Label>
              </div>
            </div>

            {/* View toggle */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">View:</span>
              <TabsList>
                <TabsTrigger value="table">Table</TabsTrigger>
                <TabsTrigger value="kanban">Kanban</TabsTrigger>
                <TabsTrigger value="calendar">Calendar</TabsTrigger>
              </TabsList>
            </div>
          </div>

          {/* Summary strip */}
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              icon={ClipboardList}
              label="Active applications"
              value={stats.total}
              hint="not archived"
            />
            <StatCard
              icon={CalendarClock}
              label="Interviews scheduled"
              value={stats.interviews}
              hint="upcoming interviews"
            />
            <StatCard icon={Target} label="Offers" value={stats.offers} hint="status: Offer Received" tone="success" />
            <StatCard
              icon={AlertTriangle}
              label="Overdue follow-ups"
              value={stats.overdue}
              hint="needs your action"
              tone="warning"
            />
          </div>

          {/* Table view */}
          <TabsContent value="table" className="mt-4">
            {filtered.length === 0 ? (
              <Card className="p-10 text-center">
                <Briefcase className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                {hasFilters || showArchived ? (
                  <>
                    <p className="mt-3 text-sm font-medium">No applications match this view</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {showArchived
                        ? "Nothing is archived yet — archived applications will show up here."
                        : "Try a different search term or clear the status filter."}
                    </p>
                    <Button
                      className="mt-4"
                      variant="outline"
                      onClick={() => {
                        setQuery("");
                        setStatusFilter("all");
                        setLabelFilters([]);
                        setShowArchived(false);
                      }}
                    >
                      Clear filters
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="mt-3 text-sm font-medium">No applications yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Start tracking the jobs you are interested in — you can log an application before you
                      even apply.
                    </p>
                    <Button className="mt-4" onClick={openCreate}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      New application
                    </Button>
                  </>
                )}
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-2.5 font-medium">Company</th>
                        <th className="px-4 py-2.5 font-medium">Role</th>
                        <th className="px-4 py-2.5 font-medium">Status</th>
                        <th className="px-4 py-2.5 font-medium">Applied</th>
                        <th className="px-4 py-2.5 font-medium">Interview</th>
                        <th className="px-4 py-2.5 font-medium">Follow-up</th>
                        <th className="px-4 py-2.5 font-medium">Arrangement</th>
                        <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((app) => {
                        const days = daysUntil(app.interviewAt);
                        return (
                          <tr
                            key={app.id}
                            className="cursor-pointer border-b last:border-b-0 hover:bg-accent/40"
                            tabIndex={0}
                            onClick={() => openEdit(app)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") openEdit(app);
                            }}
                          >
                            <td className="px-4 py-2.5 font-medium">
                              {app.companyName}
                              {app.archivedAt ? (
                                <Badge variant="optional" className="ml-2">
                                  Archived
                                </Badge>
                              ) : null}
                            </td>
                            <td className="px-4 py-2.5 text-muted-foreground">
                              {app.jobTitle}
                              <LabelChips labels={app.labels} />
                            </td>
                            <td className="px-4 py-2.5">
                              <StatusBadge status={app.status} />
                            </td>
                            <td className="px-4 py-2.5 text-muted-foreground">{formatDate(app.appliedAt)}</td>
                            <td className="px-4 py-2.5">
                              <span className="text-muted-foreground">{formatDate(app.interviewAt)}</span>
                              {days !== null && days >= 0 && days <= 7 && <InterviewChip app={app} />}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-col gap-1">
                                <span
                                  className={cn(
                                    "text-muted-foreground",
                                    isOverdue(app) && "font-medium text-warning"
                                  )}
                                >
                                  {formatDate(app.followUpAt)}
                                </span>
                                <FollowUpChip app={app} />
                              </div>
                            </td>
                            <td className="px-4 py-2.5 text-muted-foreground">{app.workArrangement ?? "—"}</td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Edit ${app.jobTitle} at ${app.companyName}`}
                                  title="Edit"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEdit(app);
                                  }}
                                >
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={
                                    app.archivedAt
                                      ? `Restore ${app.jobTitle} at ${app.companyName}`
                                      : `Archive ${app.jobTitle} at ${app.companyName}`
                                  }
                                  title={app.archivedAt ? "Restore" : "Archive"}
                                  disabled={busyId === app.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void toggleArchive(app);
                                  }}
                                >
                                  {app.archivedAt ? (
                                    <ArchiveRestore className="h-4 w-4" />
                                  ) : (
                                    <Archive className="h-4 w-4" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete ${app.jobTitle} at ${app.companyName}`}
                                  title="Delete"
                                  disabled={busyId === app.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void removeApplication(app);
                                  }}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </TabsContent>

          {/* Kanban view */}
          <TabsContent value="kanban" className="mt-4">
            <div className="flex gap-3 overflow-x-auto pb-4">
              {JOB_STATUSES.map((status, idx) => {
                const items = filtered.filter((a) => a.status === status);
                const columnTone =
                  status === "Offer Received"
                    ? "border-success/40 bg-success/5"
                    : status === "Rejected" || status === "Withdrawn"
                      ? "border-border bg-muted/40"
                      : "border-border bg-card";
                return (
                  <div
                    key={status}
                    className={cn("flex w-64 shrink-0 flex-col rounded-lg border", columnTone)}
                  >
                    <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {status}
                      </h3>
                      <Badge variant={STATUS_BADGE[status] ?? "outline"}>{items.length}</Badge>
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-2">
                      {items.length === 0 ? (
                        <p className="px-1 py-2 text-xs text-muted-foreground">Empty</p>
                      ) : (
                        items.map((app) => (
                          <div key={app.id} className="rounded-md border bg-card p-2.5 shadow-sm">
                            <button
                              type="button"
                              className="text-left"
                              onClick={() => openEdit(app)}
                              aria-label={`Edit ${app.jobTitle} at ${app.companyName}`}
                            >
                              <p className="text-sm font-medium leading-tight">{app.companyName}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">{app.jobTitle}</p>
                            </button>
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              {app.followUpAt && <FollowUpChip app={app} />}
                              <InterviewChip app={app} />
                            </div>
                            <LabelChips labels={app.labels} />
                            <div className="mt-2 flex items-center justify-between border-t pt-2">
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  aria-label={`Move ${app.jobTitle} at ${app.companyName} to ${
                                    JOB_STATUSES[idx - 1] ?? "the previous stage"
                                  }`}
                                  title="Move to previous stage"
                                  disabled={idx === 0 || busyId === app.id}
                                  onClick={() => void moveStatus(app, -1)}
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  aria-label={`Move ${app.jobTitle} at ${app.companyName} to ${
                                    JOB_STATUSES[idx + 1] ?? "the next stage"
                                  }`}
                                  title="Move to next stage"
                                  disabled={idx === JOB_STATUSES.length - 1 || busyId === app.id}
                                  onClick={() => void moveStatus(app, 1)}
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  aria-label={
                                    app.archivedAt
                                      ? `Restore ${app.jobTitle} at ${app.companyName}`
                                      : `Archive ${app.jobTitle} at ${app.companyName}`
                                  }
                                  title={app.archivedAt ? "Restore" : "Archive"}
                                  disabled={busyId === app.id}
                                  onClick={() => void toggleArchive(app)}
                                >
                                  {app.archivedAt ? (
                                    <ArchiveRestore className="h-3.5 w-3.5" />
                                  ) : (
                                    <Archive className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  aria-label={`Delete ${app.jobTitle} at ${app.companyName}`}
                                  title="Delete"
                                  disabled={busyId === app.id}
                                  onClick={() => void removeApplication(app)}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {filtered.length === 0 && (
              <Card className="p-8 text-center">
                <p className="text-sm font-medium">
                  {showArchived ? "No archived applications in this view" : "No applications in this view"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hasFilters
                    ? "Try a different search term or clear the status filter."
                    : "Add your first application to start filling the board."}
                </p>
                {!hasFilters && !showArchived && (
                  <Button className="mt-4" onClick={openCreate}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New application
                  </Button>
                )}
              </Card>
            )}
          </TabsContent>

          {/* Calendar view */}
          <TabsContent value="calendar" className="mt-4">
            <CalendarView apps={filtered} onOpenApp={openEdit} />
          </TabsContent>
        </Tabs>
      )}

      {/* Pipeline analytics */}
      {!loading && !error && activeApps !== null && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Pipeline insights</CardTitle>
            <CardDescription>
              Estimated funnel from your applications&apos; current status and drop-off observations with
              practical suggestions. These are possible explanations, not definitive conclusions.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <p className="section-title mb-2">Funnel (estimate from current statuses)</p>
              <div className="space-y-1.5">
                {funnel.map((stage) => (
                  <div key={stage.status} className="flex items-center gap-3">
                    <span className="w-44 shrink-0 truncate text-xs text-muted-foreground">{stage.status}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          stage.status === "Offer Received" ? "bg-success" : "bg-primary"
                        )}
                        style={{ width: `${Math.max(stage.reachedPct, stage.count > 0 ? 4 : 0)}%` }}
                        role="img"
                        aria-label={`${stage.status}: ${stage.count} application(s), ${stage.reachedPct}% reached this stage`}
                      />
                    </div>
                    <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                      {stage.count} · {stage.reachedPct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="section-title mb-2">Observations</p>
              {insights.length === 0 ? (
                <Alert variant="success">
                  <p>
                    No drop-off signals yet — keep applications, interviews and follow-ups up to date and
                    suggestions will appear here.
                  </p>
                </Alert>
              ) : (
                <div className="space-y-2">
                  {insights.map((insight) => (
                    <Alert key={insight.message} variant="info">
                      <p className="font-medium">{insight.message}</p>
                      <p className="mt-1 text-sm">{insight.suggestion}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{insight.caveat}</p>
                    </Alert>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <ApplicationFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editing={editing}
        existing={allApps}
        onSaved={(result) => {
          setNotice(result.duplicateWarning ?? null);
          void load();
        }}
      />
    </div>
  );
}

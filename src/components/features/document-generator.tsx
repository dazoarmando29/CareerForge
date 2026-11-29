"use client";

/**
 * Career Document Generator (PROJECT_SPEC §23).
 * Deterministic drafts built ONLY from the user's real profile/resume facts
 * (see @/lib/documents/generator). Missing facts stay [PLACEHOLDERS] — never
 * invented. NOTHING is ever sent automatically: every draft is editable and
 * the user copies/sends it themselves after review.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  Info,
  Loader2,
  PencilLine,
  RefreshCw,
  Save,
  Trash2,
  Wand2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import {
  DOCUMENT_KINDS,
  generateDocument,
  type DocumentContext,
  type DocumentKind,
  type GeneratedDocument,
} from "@/lib/documents/generator";
import type { ProfileDto } from "@/types/profile";
import type { ResumeDto } from "@/lib/resume/dto";
import { cn, formatDate, safeFilename } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types (mirror the /api/documents DTO)
// ---------------------------------------------------------------------------

interface SavedDocumentDto {
  id: number;
  type: string;
  title: string;
  content: string;
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

function subjectOf(metadata: Record<string, unknown>): string | null {
  return typeof metadata.subject === "string" && metadata.subject.trim().length > 0
    ? metadata.subject
    : null;
}

/** Text used for Copy and Download .txt (subject line included when present). */
function composeText(subject: string | null, content: string): string {
  return subject ? `Subject: ${subject}\n\n${content}` : content;
}

function downloadTxt(fileName: string, text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function kindLabel(type: string): string {
  return DOCUMENT_KINDS.find((k) => k.kind === type)?.label ?? type;
}

// ---------------------------------------------------------------------------
// Context form state
// ---------------------------------------------------------------------------

interface ContextForm {
  companyName: string;
  roleTitle: string;
  recipientName: string;
  jobSource: string;
  meetingDetails: string;
  researchedFact: string;
  salaryRange: string;
  referenceName: string;
  customNotes: string;
}

const EMPTY_CONTEXT: ContextForm = {
  companyName: "",
  roleTitle: "",
  recipientName: "",
  jobSource: "",
  meetingDetails: "",
  researchedFact: "",
  salaryRange: "",
  referenceName: "",
  customNotes: "",
};

// ---------------------------------------------------------------------------
// Saved document card
// ---------------------------------------------------------------------------

function SavedDocumentCard({
  doc,
  busy,
  onUpdate,
  onDelete,
}: {
  doc: SavedDocumentDto;
  busy: boolean;
  onUpdate: (id: number, patch: { title?: string; content?: string }) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(doc.title);
  const [contentDraft, setContentDraft] = useState(doc.content);
  const [copied, setCopied] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const subject = subjectOf(doc.metadata);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(composeText(subject, doc.content));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.alert("Could not copy to the clipboard — please select and copy the text manually.");
    }
  };

  return (
    <div className="rounded-md border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-[12rem] flex-1">
          <p className="font-medium">{doc.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge variant="info">{kindLabel(doc.type)}</Badge>
            {subject && <Badge variant="outline">Subject: {subject}</Badge>}
            <span className="text-xs text-muted-foreground">Saved {formatDate(doc.updatedAt)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => void copy()}>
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
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              downloadTxt(`${safeFilename(doc.title)}.txt`, composeText(subject, doc.content))
            }
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            Download .txt
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing((v) => !v)}>
            <PencilLine className="h-3.5 w-3.5" aria-hidden />
            {editing ? "Close" : "Edit"}
          </Button>
          {confirmingDelete ? (
            <>
              <Button size="sm" variant="destructive" disabled={busy} onClick={() => void onDelete(doc.id)}>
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

      {editing && (
        <div className="mt-3 space-y-2 border-t pt-3">
          <div className="space-y-1">
            <Label htmlFor={`doc-title-${doc.id}`}>Title</Label>
            <Input
              id={`doc-title-${doc.id}`}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`doc-content-${doc.id}`}>Content</Label>
            <Textarea
              id={`doc-content-${doc.id}`}
              rows={12}
              value={contentDraft}
              onChange={(e) => setContentDraft(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={busy || !titleDraft.trim() || !contentDraft.trim()}
              onClick={() => {
                void onUpdate(doc.id, { title: titleDraft.trim(), content: contentDraft });
                setEditing(false);
              }}
            >
              <Save className="h-3.5 w-3.5" aria-hidden />
              Save changes
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTitleDraft(doc.title);
                setContentDraft(doc.content);
                setEditing(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main view
// ---------------------------------------------------------------------------

export function DocumentGeneratorView() {
  // Real source data — profile and resume only, never invented.
  const [profile, setProfile] = useState<ProfileDto | null>(null);
  const [resumes, setResumes] = useState<ResumeDto[] | null>(null);
  const [resumeId, setResumeId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [kind, setKind] = useState<DocumentKind>("cover-letter");
  const [form, setForm] = useState<ContextForm>(EMPTY_CONTEXT);

  const [generated, setGenerated] = useState<GeneratedDocument | null>(null);
  const [subjectDraft, setSubjectDraft] = useState("");
  const [bodyDraft, setBodyDraft] = useState("");
  const [saveTitle, setSaveTitle] = useState("");

  const [savedDocs, setSavedDocs] = useState<SavedDocumentDto[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((body: { profile?: ProfileDto | null }) => setProfile(body.profile ?? null))
      .catch((e) => setLoadError(`Could not load your profile: ${String(e)}`));

    fetch("/api/resumes")
      .then((r) => r.json())
      .then((body: { resumes?: ResumeDto[] }) => {
        const list = body.resumes ?? [];
        setResumes(list);
        const primary = list.find((r) => r.isPrimary) ?? list[0] ?? null;
        setResumeId(primary ? primary.id : null);
      })
      .catch((e) => setLoadError(`Could not load your resumes: ${String(e)}`));

    fetch("/api/documents")
      .then((r) => r.json())
      .then((body: { documents?: SavedDocumentDto[] }) => setSavedDocs(body.documents ?? []))
      .catch((e) => setLoadError(`Could not load your saved documents: ${String(e)}`));
  }, []);

  const setField = (key: keyof ContextForm, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const selectedResume: ResumeDto | null = resumes?.find((r) => r.id === resumeId) ?? null;

  const runGenerate = () => {
    const doc = generateDocument(kind, profile, selectedResume?.document ?? null, {
      ...form,
    } satisfies DocumentContext);
    setGenerated(doc);
    setSubjectDraft(doc.subject ?? "");
    setBodyDraft(doc.body);
    setSaveTitle(doc.title);
    setError(null);
  };

  const copyGenerated = async () => {
    try {
      await navigator.clipboard.writeText(composeText(subjectDraft.trim() || null, bodyDraft));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.alert("Could not copy to the clipboard — please select and copy the text manually.");
    }
  };

  const saveGenerated = async () => {
    if (!generated) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: generated.kind,
          title: saveTitle.trim() || generated.title,
          content: bodyDraft,
          metadata: {
            kind: generated.kind,
            subject: subjectDraft.trim() || null,
            missingEvidence: generated.missingEvidence,
            editingTips: generated.editingTips,
            context: { ...form },
          },
        }),
      });
      const body: { document?: SavedDocumentDto; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Saving failed");
      const created = body.document;
      if (created) setSavedDocs((prev) => [created, ...(prev ?? [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const updateDocument = async (id: number, patch: { title?: string; content?: string }) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body: { document?: SavedDocumentDto; error?: string } = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Update failed");
      const updated = body.document;
      if (updated) setSavedDocs((prev) => prev?.map((d) => (d.id === id ? updated : d)) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  };

  const deleteDocument = async (id: number) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      const body: { error?: string } = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      setSavedDocs((prev) => prev?.filter((d) => d.id !== id) ?? null);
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
            Drafts here are built only from your real profile and resume facts. Missing facts stay as
            <strong> [PLACEHOLDERS] </strong>— they are never invented. Fill them with true
            information before you send anything.
          </span>
        </span>
      </Alert>

      {loadError && <Alert variant="destructive">{loadError}</Alert>}
      {error && (
        <Alert variant="destructive">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => setError(null)}>
              Dismiss
            </Button>
          </div>
        </Alert>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* 1. Kind selector                                                 */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>1. Choose the document kind</CardTitle>
          <CardDescription>
            Twelve kinds of career documents — each one deterministic and editable. No AI account
            needed; generation runs on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {DOCUMENT_KINDS.map((k) => (
              <button
                key={k.kind}
                type="button"
                aria-pressed={kind === k.kind}
                onClick={() => setKind(k.kind)}
                className={cn(
                  "rounded-md border p-3 text-left transition-colors",
                  kind === k.kind
                    ? "border-primary bg-primary/5"
                    : "border-input hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <p className="text-sm font-medium">{k.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{k.description}</p>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* 2. Context form                                                  */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>2. Add the real context</CardTitle>
          <CardDescription>
            Everything you type here is used verbatim in the draft. Leave a field blank and it
            becomes a clearly-marked placeholder instead of a guess.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="dg-resume">Use this resume&apos;s facts</Label>
            {resumes && resumes.length > 1 && resumeId != null ? (
              <Select value={String(resumeId)} onValueChange={(v) => setResumeId(Number(v))}>
                <SelectTrigger id="dg-resume" className="w-full sm:w-80">
                  <SelectValue placeholder="Choose a resume" />
                </SelectTrigger>
                <SelectContent>
                  {resumes.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {r.title}
                      {r.isPrimary ? " (primary)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  {resumes === null
                    ? "Loading your resumes…"
                    : selectedResume
                      ? `Using “${selectedResume.title}”${selectedResume.isPrimary ? " (primary)" : ""}.`
                      : "No resume on file — the draft will use your profile only."}
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link href="/resume-studio">Resume studio</Link>
                </Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {profile
                ? `Profile loaded${profile.fullName ? ` — ${profile.fullName}` : ""}. The generator never invents skills, jobs, or achievements.`
                : resumes === null
                  ? "Loading…"
                  : "No profile on file — fill in My Profile for stronger drafts."}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="dg-company">Company</Label>
              <Input
                id="dg-company"
                placeholder="e.g. Accenture Philippines"
                value={form.companyName}
                onChange={(e) => setField("companyName", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-role">Role / position</Label>
              <Input
                id="dg-role"
                placeholder="e.g. IT Support Specialist"
                value={form.roleTitle}
                onChange={(e) => setField("roleTitle", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-recipient">Recipient name</Label>
              <Input
                id="dg-recipient"
                placeholder="e.g. Ms. Reyes (blank → “Hiring Manager”)"
                value={form.recipientName}
                onChange={(e) => setField("recipientName", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-source">Where you found the job</Label>
              <Input
                id="dg-source"
                placeholder="e.g. on your careers page / LinkedIn"
                value={form.jobSource}
                onChange={(e) => setField("jobSource", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-meeting">Meeting details</Label>
              <Input
                id="dg-meeting"
                placeholder="Date, time, and location/video link"
                value={form.meetingDetails}
                onChange={(e) => setField("meetingDetails", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-salary">Salary range (with public source)</Label>
              <Input
                id="dg-salary"
                placeholder="e.g. PHP 28,000–35,000 (JobStreet, Nov 2026)"
                value={form.salaryRange}
                onChange={(e) => setField("salaryRange", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Used by the salary negotiation email — cite a real researched range, never a made-up
                competing offer.
              </p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-reference">Reference name</Label>
              <Input
                id="dg-reference"
                placeholder="Teacher / supervisor / mentor"
                value={form.referenceName}
                onChange={(e) => setField("referenceName", e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Used by the reference request letter.</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="dg-fact">One researched company fact</Label>
              <Input
                id="dg-fact"
                placeholder="A real fact you verified (use Company Research)"
                value={form.researchedFact}
                onChange={(e) => setField("researchedFact", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="dg-notes">Custom notes</Label>
            <Textarea
              id="dg-notes"
              rows={3}
              placeholder="Anything else that is true and relevant (e.g. the date you applied, how you know your reference)"
              value={form.customNotes}
              onChange={(e) => setField("customNotes", e.target.value)}
            />
          </div>

          <div>
            <Button onClick={runGenerate}>
              <Wand2 className="h-4 w-4" aria-hidden />
              Generate draft
            </Button>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Generation runs locally in your browser using only the facts above plus your
              profile/resume — nothing is uploaded.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- */}
      {/* Generated draft                                                  */}
      {/* ---------------------------------------------------------------- */}
      {generated && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>3. Review and edit the draft</CardTitle>
            <CardDescription>{generated.title}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Alert variant="warning">
              <span className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                <span className="font-medium">
                  Review and edit before sending — nothing is ever sent automatically.
                </span>
              </span>
            </Alert>

            {generated.missingEvidence.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Info className="h-3.5 w-3.5" aria-hidden />
                  Missing evidence — fill these with real information
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {generated.missingEvidence.map((m) => (
                    <Badge key={m} variant="warning">
                      {m}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {subjectDraft !== "" || generated.subject !== null ? (
              <div className="space-y-1">
                <Label htmlFor="dg-subject">Subject</Label>
                <Input
                  id="dg-subject"
                  value={subjectDraft}
                  onChange={(e) => setSubjectDraft(e.target.value)}
                />
              </div>
            ) : null}

            <div className="space-y-1">
              <Label htmlFor="dg-body">Body</Label>
              <Textarea
                id="dg-body"
                rows={16}
                value={bodyDraft}
                onChange={(e) => setBodyDraft(e.target.value)}
              />
            </div>

            {generated.editingTips.length > 0 && (
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden />
                  Editing tips
                </p>
                <ul className="mt-2 space-y-1.5">
                  {generated.editingTips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="dg-save-title">Save as</Label>
                <Input
                  id="dg-save-title"
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  className="w-full sm:w-80"
                />
              </div>
              <Button onClick={() => void saveGenerated()} disabled={saving || !bodyDraft.trim()}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Save className="h-4 w-4" aria-hidden />
                )}
                Save to library
              </Button>
              <Button variant="outline" onClick={() => void copyGenerated()}>
                {copied ? (
                  <>
                    <ClipboardCheck className="h-4 w-4 text-success" aria-hidden />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden />
                    Copy
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  downloadTxt(
                    `${safeFilename(saveTitle || generated.title)}.txt`,
                    composeText(subjectDraft.trim() || null, bodyDraft)
                  )
                }
              >
                <Download className="h-4 w-4" aria-hidden />
                Download .txt
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Saved library                                                    */}
      {/* ---------------------------------------------------------------- */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" aria-hidden />
            Saved documents
          </CardTitle>
          <CardDescription>
            Your local library. Editing changes only what is stored here — nothing leaves this app.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {savedDocs === null ? (
            <div className="space-y-2" aria-busy="true" aria-label="Loading saved documents">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : savedDocs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing saved yet. Generate a draft above, review it, then press{" "}
              <strong>Save to library</strong>.
            </p>
          ) : (
            savedDocs.map((doc) => (
              <SavedDocumentCard
                key={doc.id}
                doc={doc}
                busy={busyId === doc.id}
                onUpdate={updateDocument}
                onDelete={deleteDocument}
              />
            ))
          )}
        </CardContent>
      </Card>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        This generator is deterministic (no AI account required) and works offline. It uses only the
        facts in your profile and resume — it never fabricates credentials, employers, or
        achievements.
      </p>
    </div>
  );
}

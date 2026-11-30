"use client";

/**
 * Resume Studio (spec §6): three-panel workspace —
 * left: editable sections, center: live preview, right: AI/design/export tools.
 * Mobile uses accessible tabs. Autosave + undo/redo live in useResumeEditor.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  FilePlus2,
  ListChecks,
  Loader2,
  Redo2,
  Target,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, Skeleton } from "@/components/ui/misc";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import { ResumePreview } from "@/components/features/resume-preview";
import { ImportPanel } from "@/components/features/resume-editor/import-panel";
import { ContactEditor, SectionCard, AddSectionControl } from "@/components/features/resume-editor/section-editor";
import { DesignPanel } from "@/components/features/resume-editor/design-panel";
import { AiPanel } from "@/components/features/resume-editor/ai-panel";
import { ExportPanel } from "@/components/features/resume-editor/export-panel";
import { useResumeEditor } from "@/components/features/resume-editor/use-resume-editor";
import type { ResumeDto } from "@/lib/resume/dto";

function SaveIndicator({ state, lastSavedAt }: { state: string; lastSavedAt: number | null }) {
  const map: Record<string, { label: string; className: string }> = {
    saved: { label: "Saved", className: "text-success" },
    saving: { label: "Saving…", className: "text-muted-foreground" },
    dirty: { label: "Unsaved changes", className: "text-warning" },
    error: { label: "Save failed", className: "text-destructive" },
  };
  const info = map[state] ?? map.saved;
  return (
    <span className={`text-xs ${info.className}`} role="status">
      {info.label}
      {state === "saved" && lastSavedAt ? ` · ${new Date(lastSavedAt).toLocaleTimeString()}` : ""}
    </span>
  );
}

function EditorWorkspace({
  initial,
  onResumesChanged,
}: {
  initial: ResumeDto;
  onResumesChanged: () => void;
}) {
  const editor = useResumeEditor({
    resumeId: initial.id,
    title: initial.title,
    targetRole: initial.targetRole,
    document: initial.document,
  });
  const { doc, setDoc, saveNow, saveState, saveError, lastSavedAt, undo, redo, canUndo, canRedo } = editor;

  const moveSection = (index: number, direction: -1 | 1) => {
    setDoc((d) => {
      const sections = [...d.sections];
      const target = index + direction;
      if (target < 0 || target >= sections.length) return d;
      const [moved] = sections.splice(index, 1);
      sections.splice(target, 0, moved);
      return { ...d, sections };
    });
  };

  const removeSection = (id: string) => {
    setDoc((d) => ({ ...d, sections: d.sections.filter((s) => s.id !== id) }));
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Resume title"
          value={editor.title}
          onChange={(e) => editor.setTitle(e.target.value)}
          className="w-56"
        />
        <Input
          aria-label="Target role"
          placeholder="Target role (e.g. IT Support Specialist)"
          value={editor.targetRole ?? ""}
          onChange={(e) => editor.setTargetRole(e.target.value)}
          className="w-64"
        />
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={undo} disabled={!canUndo} aria-label="Undo">
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={redo} disabled={!canRedo} aria-label="Redo">
            <Redo2 className="h-4 w-4" />
          </Button>
        </div>
        <SaveIndicator state={saveState} lastSavedAt={lastSavedAt} />
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/resume-analysis">
              <Target className="h-3.5 w-3.5" aria-hidden /> Analyze resume
            </Link>
          </Button>
        </div>
      </div>

      {saveError && (
        <Alert variant="destructive">
          Autosave failed: {saveError} —{" "}
          <button type="button" className="underline" onClick={() => void saveNow()}>
            retry now
          </button>
        </Alert>
      )}

      {initial.originalText && (
        <details className="rounded-md border bg-card">
          <summary className="cursor-pointer px-4 py-2 text-sm font-medium">
            Original extracted text (use it to correct parsing mistakes)
          </summary>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t px-4 py-3 text-xs text-muted-foreground">
            {initial.originalText}
          </pre>
        </details>
      )}

      {/* Desktop: 3 panels. Mobile: tabs. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(320px,380px)_1fr_minmax(300px,340px)]">
        {/* Editor */}
        <div className="space-y-3 xl:max-h-[calc(100vh-14rem)] xl:overflow-y-auto xl:pr-1">
          <section className="rounded-lg border bg-card p-3">
            <p className="section-title mb-2">Contact</p>
            <ContactEditor doc={doc} setDoc={setDoc} />
          </section>
          <div className="flex items-center justify-between px-1">
            <p className="section-title">Sections (drag to reorder)</p>
          </div>
          {doc.sections.map((section, index) => (
            <SectionCard
              key={section.id}
              section={section}
              index={index}
              total={doc.sections.length}
              setDoc={setDoc}
              onMove={moveSection}
              onRemove={removeSection}
            />
          ))}
          <AddSectionControl setDoc={setDoc} />
        </div>

        {/* Preview */}
        <div className="xl:max-h-[calc(100vh-14rem)] xl:overflow-y-auto">
          <div className="mb-2 flex items-center justify-between">
            <p className="section-title">Live preview</p>
            <Badge variant="outline">Updates as you type</Badge>
          </div>
          <ResumePreview doc={doc} />
        </div>

        {/* Tools */}
        <div className="xl:max-h-[calc(100vh-14rem)] xl:overflow-y-auto">
          <Tabs defaultValue="design">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="design">Design</TabsTrigger>
              <TabsTrigger value="ai">AI tools</TabsTrigger>
              <TabsTrigger value="export">Export</TabsTrigger>
            </TabsList>
            <TabsContent value="design" className="mt-3">
              <DesignPanel doc={doc} setDoc={setDoc} />
            </TabsContent>
            <TabsContent value="ai" className="mt-3">
              <AiPanel doc={doc} setDoc={setDoc} />
            </TabsContent>
            <TabsContent value="export" className="mt-3">
              <ExportPanel
                resumeId={editor.resumeId}
                doc={doc}
                setDoc={setDoc}
                onSaveFirst={async () => {
                  await saveNow();
                }}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

export function ResumeStudio() {
  const [resumes, setResumes] = useState<ResumeDto[] | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dupeCount, setDupeCount] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadResumes = useCallback(() => {
    fetch("/api/resumes")
      .then((r) => r.json())
      .then((body) => {
        const list = (body.resumes ?? []) as ResumeDto[];
        setResumes(list);
        setActiveId((current) => (current && list.some((r) => r.id === current) ? current : list[0]?.id ?? null));
      })
      .catch((e) => setError(String(e)));
  }, []);

  const loadDupeInfo = useCallback(() => {
    fetch("/api/resumes/dedupe")
      .then((r) => r.json())
      .then((body) => setDupeCount(typeof body.duplicateCount === "number" ? body.duplicateCount : null))
      .catch(() => setDupeCount(null));
  }, []);

  useEffect(() => {
    loadResumes();
    loadDupeInfo();
  }, [loadResumes, loadDupeInfo]);

  const createBlank = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled Resume" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not create resume");
      loadResumes();
      loadDupeInfo();
      setActiveId(body.resume.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCreating(false);
    }
  };

  const deleteResume = async (id: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      setNotice("Resume deleted.");
      setDeleteOpen(false);
      loadResumes();
      loadDupeInfo();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const setPrimary = async (id: number) => {
    await fetch(`/api/resumes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    }).catch(() => undefined);
    loadResumes();
  };

  const cleanupDuplicates = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/resumes/dedupe", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Cleanup failed");
      setNotice(body.message);
      loadResumes();
      loadDupeInfo();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const active = resumes?.find((r) => r.id === activeId) ?? null;

  if (resumes === null) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground">Resume:</p>
        <Select
          value={activeId ? String(activeId) : ""}
          onValueChange={(v) => setActiveId(Number(v))}
        >
          <SelectTrigger className="w-64">
            <SelectValue placeholder={resumes.length ? "Choose a resume" : "No resumes yet"} />
          </SelectTrigger>
          <SelectContent>
            {resumes.map((r) => (
              <SelectItem key={r.id} value={String(r.id)}>
                {r.title}
                {r.isPrimary ? " ★" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={createBlank} disabled={creating}>
          {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <FilePlus2 className="h-3.5 w-3.5" aria-hidden />}
          New blank resume
        </Button>
        <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
          <Upload className="h-3.5 w-3.5" aria-hidden /> Import existing resume
        </Button>
        <Button variant="outline" size="sm" onClick={() => setManageOpen(true)}>
          <ListChecks className="h-3.5 w-3.5" aria-hidden /> Manage
        </Button>
        {active && (
          <Button variant="outline" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete
          </Button>
        )}
      </div>

      {notice && (
        <Alert variant="success">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4" aria-hidden /> {notice}
          </span>
        </Alert>
      )}
      {dupeCount !== null && dupeCount > 0 && (
        <Alert variant="warning">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            <span>
              {dupeCount} duplicate resume(s) with identical content were found in your library.
            </span>
            <Button size="sm" variant="outline" disabled={busy} onClick={cleanupDuplicates}>
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
              Clean up duplicates
            </Button>
          </span>
        </Alert>
      )}
      {error && <Alert variant="destructive">{error}</Alert>}

      {active ? (
        <EditorWorkspace key={active.id} initial={active} onResumesChanged={loadResumes} />
      ) : (
        <div className="rounded-lg border bg-card p-8 text-center">
          <h2 className="text-base font-semibold">Start with your existing resume</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Import your current resume (PDF, DOCX, TXT, RTF, or pasted text) and CareerForge will structure it
            for editing. You will see the original text beside the parsed fields so you can fix any mistakes.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden /> Import resume
            </Button>
            <Button variant="outline" onClick={createBlank}>
              Start blank
            </Button>
          </div>
        </div>
      )}

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Import your resume</DialogTitle>
            <DialogDescription>
              Upload a file or paste text. Your file is parsed locally — it is never uploaded to any external
              service. Identical content is never imported twice.
            </DialogDescription>
          </DialogHeader>
          <ImportPanel
            onImported={(resume) => {
              loadResumes();
              loadDupeInfo();
              setActiveId(resume.id);
              setImportOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>

      {/* Delete active resume */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{active?.title}”?</DialogTitle>
            <DialogDescription>
              This permanently removes this resume and its version snapshots. Export a JSON backup first if you
              might want it later. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy || !active}
              onClick={() => active && void deleteResume(active.id)}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
              Delete permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage all resumes */}
      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manage resumes</DialogTitle>
            <DialogDescription>
              {resumes?.length ?? 0} resume(s) in your library. Duplicates are detected by CONTENT, so differently
              named copies of the same resume are found too.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] space-y-2 overflow-y-auto">
            {resumes?.map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-md border px-3 py-2">
                <button
                  type="button"
                  className="flex-1 text-left"
                  onClick={() => {
                    setActiveId(r.id);
                    setManageOpen(false);
                  }}
                >
                  <p className="text-sm font-medium">
                    {r.title}{" "}
                    {r.isPrimary && <Badge variant="info">primary</Badge>}{" "}
                    {r.id === activeId && <Badge variant="outline">open</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Updated {new Date(r.updatedAt).toLocaleString("en-PH")}
                    {r.importedFrom ? ` · imported from ${r.importedFrom}` : ""}
                  </p>
                </button>
                {!r.isPrimary && (
                  <Button size="sm" variant="ghost" onClick={() => void setPrimary(r.id)}>
                    Set primary
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => void deleteResume(r.id)}
                  aria-label={`Delete ${r.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </Button>
              </div>
            ))}
            {resumes?.length === 0 && (
              <p className="text-sm text-muted-foreground">No resumes yet — import one to get started.</p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">
              {dupeCount !== null && dupeCount > 0
                ? `${dupeCount} duplicate(s) detected — cleanup keeps the best copy and preserves the rest as recoverable versions.`
                : "No duplicates detected."}
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !dupeCount}
              onClick={cleanupDuplicates}
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <ListChecks className="h-3.5 w-3.5" aria-hidden />}
              Remove duplicates ({dupeCount ?? 0})
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

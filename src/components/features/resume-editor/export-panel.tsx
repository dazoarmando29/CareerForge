"use client";

/**
 * Export panel (spec §8): PDF/DOCX/TXT/JSON downloads with customizable
 * filenames, pre-flight layout validation, print-friendly mode, and version
 * snapshots with restore.
 */
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Download,
  FileJson,
  FileText,
  History,
  Loader2,
  Printer,
  Save,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import type { ResumeDocument } from "@/types/resume";
import { safeFilename } from "@/lib/utils";

type SetDoc = (next: ResumeDocument | ((prev: ResumeDocument) => ResumeDocument)) => void;

interface VersionRow {
  id: number;
  label: string;
  createdAt: number;
}

interface Warning {
  level: "critical" | "warning" | "info";
  message: string;
}

export function ExportPanel({
  resumeId,
  doc,
  setDoc,
  onSaveFirst,
}: {
  resumeId: number;
  doc: ResumeDocument;
  setDoc: SetDoc;
  onSaveFirst: () => Promise<void>;
}) {
  const [company, setCompany] = useState("");
  const [position, setPosition] = useState("");
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [checking, setChecking] = useState(false);
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filename = safeFilename(
    doc.contact.fullName || "Resume",
    company,
    position,
    "Resume"
  ).replace(/_Resume_Resume$/i, "_Resume");

  const loadVersions = () =>
    fetch(`/api/resumes/${resumeId}/versions`)
      .then((r) => r.json())
      .then((body) => setVersions(body.versions ?? []))
      .catch(() => undefined);

  const runValidation = () => {
    setChecking(true);
    fetch(`/api/resumes/${resumeId}/validate`)
      .then((r) => r.json())
      .then((body) => setWarnings(body.warnings ?? []))
      .catch((e) => setError(String(e)))
      .finally(() => setChecking(false));
  };

  useEffect(() => {
    loadVersions();
    runValidation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeId]);

  const download = async (format: "pdf" | "docx" | "txt" | "json") => {
    setError(null);
    setNotice(null);
    await onSaveFirst(); // export must reflect the latest autosaved content
    runValidation();
    const url = `/api/resumes/${resumeId}/export?format=${format}&name=${encodeURIComponent(filename)}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setNotice(`Download started (${format.toUpperCase()}).`);
  };

  const snapshot = async () => {
    setError(null);
    try {
      await onSaveFirst();
      const res = await fetch(`/api/resumes/${resumeId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "snapshot", label: `Manual snapshot ${new Date().toLocaleString("en-PH")}` }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Snapshot failed");
      setNotice("Version snapshot saved.");
      loadVersions();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const restore = async (versionId: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/resumes/${resumeId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", versionId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Restore failed");
      setDoc(body.document as ResumeDocument);
      setNotice("Version restored. The previous state was snapshotted first, so you can go back.");
      loadVersions();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <Alert variant="success">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4" aria-hidden /> {notice}
          </span>
        </Alert>
      )}
      {error && <Alert variant="destructive">{error}</Alert>}

      {/* Filename builder */}
      <div>
        <p className="section-title mb-2">File name</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="fn-company">Company (optional)</Label>
            <Input id="fn-company" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Corp" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fn-position">Position (optional)</Label>
            <Input id="fn-position" value={position} onChange={(e) => setPosition(e.target.value)} placeholder="IT Support" />
          </div>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Downloads as <code className="rounded bg-secondary px-1">{filename}.pdf</code> (extension changes per format).
        </p>
      </div>

      {/* Export validation */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="section-title">Export check</p>
          <Button variant="outline" size="sm" onClick={runValidation} disabled={checking}>
            {checking ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
            Re-check layout
          </Button>
        </div>
        {warnings.length === 0 ? (
          <p className="flex items-center gap-1.5 text-sm text-success">
            <Check className="h-4 w-4" aria-hidden /> No export problems detected.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {warnings.map((w, i) => (
              <li key={i}>
                <Alert variant={w.level === "critical" ? "destructive" : w.level === "warning" ? "warning" : "info"}>
                  <span className="inline-flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    {w.message}
                  </span>
                </Alert>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Downloads */}
      <div>
        <p className="section-title mb-2">Download</p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => download("pdf")}>
            <Download className="h-4 w-4" aria-hidden /> PDF
          </Button>
          <Button variant="outline" onClick={() => download("docx")}>
            <Download className="h-4 w-4" aria-hidden /> Word (DOCX)
          </Button>
          <Button variant="outline" onClick={() => download("txt")}>
            <FileText className="h-4 w-4" aria-hidden /> Plain text
          </Button>
          <Button variant="outline" onClick={() => download("json")}>
            <FileJson className="h-4 w-4" aria-hidden /> JSON backup
          </Button>
        </div>
        <Button variant="ghost" className="mt-2 w-full" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden /> Print-friendly mode
        </Button>
        <p className="mt-1 text-[11px] text-muted-foreground">
          PDFs are generated server-side with selectable text — no screenshots, no watermark, no ads.
        </p>
      </div>

      {/* JSON restore */}
      <div>
        <p className="section-title mb-2">Restore from JSON backup</p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent">
          <Upload className="h-4 w-4" aria-hidden />
          Choose .json backup
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const parsed = JSON.parse(await file.text());
                const docParsed = parsed.document ?? parsed;
                setDoc(docParsed as ResumeDocument);
                setNotice("Backup loaded into the editor. Review it, then it saves automatically.");
              } catch {
                setError("That file is not a valid CareerForge resume backup.");
              }
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {/* Version history */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="section-title">Version history</p>
          <Button variant="outline" size="sm" onClick={snapshot}>
            <Save className="h-3.5 w-3.5" aria-hidden /> Snapshot
          </Button>
        </div>
        {versions.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No snapshots yet. Snapshots let you restore earlier versions — useful before big edits or AI rewrites.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {versions.map((v) => (
              <li key={v.id} className="flex items-center justify-between rounded border px-2.5 py-1.5">
                <div>
                  <p className="text-xs font-medium">{v.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(v.createdAt).toLocaleString("en-PH")}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => restore(v.id)}>
                  <History className="h-3.5 w-3.5" aria-hidden /> Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Alert>
        <span className="inline-flex items-center gap-2">
          <Badge variant="info">Tip</Badge>
          Save a snapshot before applying AI rewrites or switching templates for big changes.
        </span>
      </Alert>
    </div>
  );
}

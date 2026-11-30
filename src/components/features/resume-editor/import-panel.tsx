"use client";

/**
 * Resume import (spec §5): file upload (PDF/DOCX/TXT/RTF, plus PNG/JPG through
 * in-browser OCR) or pasted text. After import, the raw extracted text stays
 * visible beside the structured editor so parsing mistakes can be corrected.
 * OCR runs entirely in the user's browser — images never leave it.
 */
import { useEffect, useRef, useState } from "react";
import { FileUp, Loader2, ScanLine, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/misc";
import type { ResumeDto } from "@/lib/resume/dto";

export function ImportPanel({ onImported }: { onImported: (resume: ResumeDto) => void }) {
  const [mode, setMode] = useState<"file" | "paste">("file");
  const [pasteText, setPasteText] = useState("");
  const [busy, setBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [unassigned, setUnassigned] = useState<string[]>([]);
  const [useAi, setUseAi] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((body) => setAiConfigured(Boolean(body?.ai?.configured)))
      .catch(() => setAiConfigured(false));
  }, []);

  const postText = async (text: string) => {
    const res = await fetch("/api/resumes/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, useAi }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Import failed");
    setMessage(body.aiWarning ? `${body.message} (${body.aiWarning})` : body.message);
    setUnassigned(body.unassignedLines ?? []);
    onImported(body.resume as ResumeDto);
  };

  /** PNG/JPG → OCR in the browser → structured import. */
  const importImage = async (file: File) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    setOcrProgress(0);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng", 1, {
        logger: (m: { status?: string; progress?: number }) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      try {
        const { data } = await worker.recognize(file);
        const text = (data.text ?? "").trim();
        if (text.length < 20) {
          throw new Error(
            "OCR found very little text in this image. Try a sharper, higher-contrast photo — or paste the text manually."
          );
        }
        await postText(text);
        setMessage(
          "OCR extraction complete (runs in your browser — the image never leaves your computer). Review every field carefully: OCR accuracy varies with image quality."
        );
      } finally {
        await worker.terminate();
      }
    } catch (err) {
      setError(
        `${err instanceof Error ? err.message : String(err)} — OCR needs internet access the first time to download its engine (~2 MB). You can always paste the text manually instead.`
      );
    } finally {
      setBusy(false);
      setOcrProgress(null);
    }
  };

  const importFile = async (file: File) => {
    if (file.type.startsWith("image/")) {
      await importImage(file);
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/resumes/import", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Import failed");
      setMessage(body.message);
      setUnassigned(body.unassignedLines ?? []);
      onImported(body.resume as ResumeDto);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const importPaste = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await postText(pasteText);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={mode === "file" ? "default" : "outline"} size="sm" onClick={() => setMode("file")}>
          <FileUp className="h-3.5 w-3.5" aria-hidden /> Upload file
        </Button>
        <Button variant={mode === "paste" ? "default" : "outline"} size="sm" onClick={() => setMode("paste")}>
          Paste text
        </Button>
      </div>

      <label className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${aiConfigured ? "" : "opacity-60"}`}>
        <input
          type="checkbox"
          checked={useAi}
          disabled={!aiConfigured}
          onChange={(e) => setUseAi(e.target.checked)}
          className="mt-0.5 h-3.5 w-3.5"
        />
        <span>
          <strong>Use AI structuring (highest fidelity).</strong> Preserves every detail — skills and their
          categories, complete bullets, dates, projects, certification IDs. Requires a configured AI provider and
          consent (Settings → Privacy); results are schema-validated and shown for your review before saving.
          {aiConfigured === false && " — not available until an AI provider is configured."}
        </span>
      </label>

      {error && <Alert variant="destructive">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      {mode === "file" ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="flex w-full flex-col items-center gap-2 rounded-md border border-dashed px-4 py-6 text-sm text-muted-foreground hover:bg-accent"
          >
            {busy ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            ) : (
              <Upload className="h-5 w-5" aria-hidden />
            )}
            <span className="font-medium text-foreground">
              Choose your resume file (PDF, DOCX, TXT, RTF, PNG, JPG — max 10 MB)
            </span>
            <span className="text-xs">
              Files are validated and parsed locally. Images are read with OCR in your browser (first use
              downloads the OCR engine — internet needed once). Legacy .doc files are not supported — save as
              .docx or paste the text.
            </span>
          </button>
          {ocrProgress !== null && (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ScanLine className="h-3.5 w-3.5" aria-hidden />
                Reading image with OCR… {ocrProgress}%
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div className="h-full bg-primary transition-all" style={{ width: `${ocrProgress}%` }} />
              </div>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt,.rtf,.png,.jpg,.jpeg,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importFile(f);
              e.target.value = "";
            }}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="paste">Paste your resume text</Label>
          <Textarea
            id="paste"
            rows={10}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste the full text of your existing resume here…"
          />
          <Button size="sm" onClick={importPaste} disabled={busy || pasteText.trim().length < 20}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
            Import pasted text
          </Button>
        </div>
      )}

      {unassigned.length > 0 && (
        <Alert variant="warning">
          <p className="font-medium">These lines were not clearly categorized:</p>
          <ul className="mt-1 list-disc pl-5 text-xs">
            {unassigned.slice(0, 8).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          <p className="mt-1 text-xs">
            Copy anything important into the right section in the editor. Parsing is a best-effort draft — you
            are the final judge of your own resume.
          </p>
        </Alert>
      )}
    </div>
  );
}

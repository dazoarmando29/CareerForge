"use client";

/**
 * Resume editor state: document editing with undo/redo history and debounced
 * autosave (spec §6). History is capped to keep memory bounded; autosave
 * serializes the Zod-validated document to the API.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { ResumeDocument } from "@/types/resume";

export type SaveState = "saved" | "saving" | "dirty" | "error";

const HISTORY_LIMIT = 100;
const AUTOSAVE_MS = 1200;

export function useResumeEditor(initial: {
  resumeId: number;
  title: string;
  targetRole: string | null;
  document: ResumeDocument;
}) {
  const [resumeId] = useState(initial.resumeId);
  const [title, setTitle] = useState(initial.title);
  const [targetRole, setTargetRole] = useState(initial.targetRole);
  const [doc, setDocState] = useState<ResumeDocument>(initial.document);

  const past = useRef<ResumeDocument[]>([]);
  const future = useRef<ResumeDocument[]>([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const dirtyRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setDoc = useCallback((next: ResumeDocument | ((prev: ResumeDocument) => ResumeDocument)) => {
    setDocState((prev) => {
      const resolved = typeof next === "function" ? (next as (p: ResumeDocument) => ResumeDocument)(prev) : next;
      if (resolved === prev) return prev;
      past.current.push(prev);
      if (past.current.length > HISTORY_LIMIT) past.current.shift();
      future.current = [];
      dirtyRef.current = true;
      setSaveState("dirty");
      setHistoryVersion((v) => v + 1);
      return resolved;
    });
  }, []);

  const undo = useCallback(() => {
    if (past.current.length === 0) return;
    setDocState((prev) => {
      const previous = past.current.pop()!;
      future.current.push(prev);
      dirtyRef.current = true;
      setSaveState("dirty");
      setHistoryVersion((v) => v + 1);
      return previous;
    });
  }, []);

  const redo = useCallback(() => {
    if (future.current.length === 0) return;
    setDocState((prev) => {
      const next = future.current.pop()!;
      past.current.push(prev);
      dirtyRef.current = true;
      setSaveState("dirty");
      setHistoryVersion((v) => v + 1);
      return next;
    });
  }, []);

  const saveNow = useCallback(async () => {
    if (!dirtyRef.current && saveState === "saved") return;
    setSaveState("saving");
    setSaveError(null);
    try {
      const res = await fetch(`/api/resumes/${resumeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, targetRole, document: doc }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Save failed");
      dirtyRef.current = false;
      setSaveState("saved");
      setLastSavedAt(Date.now());
    } catch (err) {
      setSaveState("error");
      setSaveError(err instanceof Error ? err.message : String(err));
    }
  }, [doc, resumeId, saveState, targetRole, title]);

  // Debounced autosave.
  useEffect(() => {
    if (!dirtyRef.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveNow();
    }, AUTOSAVE_MS);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [doc, title, targetRole, saveNow]);

  // Warn before closing with unsaved changes.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  return {
    resumeId,
    doc,
    setDoc,
    title,
    setTitle,
    targetRole,
    setTargetRole,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    historyVersion,
    saveState,
    saveError,
    lastSavedAt,
    saveNow,
  };
}

"use client";

/**
 * AI editing tools (spec §6): every AI suggestion is PREVIEWED and must be
 * explicitly approved before it replaces existing content. When AI is not
 * configured, the panel explains exactly how to enable it — no dead controls.
 */
import { useEffect, useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/primitives";
import type { ResumeDocument } from "@/types/resume";

type SetDoc = (next: ResumeDocument | ((prev: ResumeDocument) => ResumeDocument)) => void;

const INSTRUCTIONS = [
  { id: "clarity", label: "Improve clarity and impact" },
  { id: "verbs", label: "Start with stronger action verbs" },
  { id: "shorten", label: "Shorten while keeping meaning" },
  { id: "grammar", label: "Fix grammar and professional tone" },
  { id: "simplify", label: "Simplify technical explanations" },
  { id: "readability", label: "Improve readability for recruiters" },
];

interface BulletSource {
  key: string;
  label: string;
  bullets: string[];
  apply: (bullets: string[]) => void;
}

function collectSources(doc: ResumeDocument, setDoc: SetDoc): BulletSource[] {
  const sources: BulletSource[] = [];
  doc.sections.forEach((section, sIdx) => {
    if (!section.visible) return;
    if (section.type === "experience" || section.type === "projects" || section.type === "custom") {
      section.items.forEach((item, iIdx) => {
        const anyItem = item as { role?: string; title?: string; bullets?: string[] };
        const bullets = anyItem.bullets ?? [];
        if (bullets.length === 0) return;
        const label = `${section.title} › ${anyItem.role || anyItem.title || `entry ${iIdx + 1}`}`;
        sources.push({
          key: `${section.id}-${item.id}`,
          label,
          bullets,
          apply: (next) =>
            setDoc((d) => ({
              ...d,
              sections: d.sections.map((s, si) => {
                if (si !== sIdx || s.type === "summary") return s;
                const items = (s as { items: Array<Record<string, unknown>> }).items.map((it, ii) =>
                  ii !== iIdx ? it : { ...it, bullets: next }
                );
                return { ...s, items } as typeof s;
              }),
            })),
        });
      });
    }
  });
  return sources;
}

export function AiPanel({ doc, setDoc }: { doc: ResumeDocument; setDoc: SetDoc }) {
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<"summary" | "bullets" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  // Summary tool state
  const [summarySuggestion, setSummarySuggestion] = useState<string | null>(null);
  const [summaryNotes, setSummaryNotes] = useState("");

  // Bullets tool state
  const sources = collectSources(doc, setDoc);
  const [sourceKey, setSourceKey] = useState<string>("");
  const [instruction, setInstruction] = useState("clarity");
  const [bulletSuggestions, setBulletSuggestions] = useState<Array<{ id: number; text: string; notes: string }> | null>(null);
  const [appliedRows, setAppliedRows] = useState<Set<number>>(new Set());

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((body) => setAiConfigured(Boolean(body?.ai?.configured)))
      .catch(() => setAiConfigured(false));
  }, []);

  const summarySection = doc.sections.find((s) => s.type === "summary");
  const summaryText = summarySection && summarySection.type === "summary" ? summarySection.text : "";

  const runSummary = async () => {
    setBusy("summary");
    setError(null);
    setErrorCode(null);
    try {
      const res = await fetch("/api/ai/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "summary",
          summary: summaryText,
          targetRole: doc.contact.headline || null,
          skills: doc.sections
            .filter((s) => s.type === "skills")
            .flatMap((s) => (s.type === "skills" ? s.items.map((i: { name: string }) => i.name) : [])),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "AI request failed");
      setSummarySuggestion(body.result.summary);
      setSummaryNotes(body.result.notes ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const applySummary = () => {
    if (summarySuggestion == null) return;
    setDoc((d) => ({
      ...d,
      sections: d.sections.map((s) =>
        s.type === "summary" ? { ...s, text: summarySuggestion } : s
      ),
    }));
    setSummarySuggestion(null);
    setSummaryNotes("");
  };

  const runBullets = async () => {
    const source = sources.find((s) => s.key === sourceKey);
    if (!source) return;
    setBusy("bullets");
    setError(null);
    setErrorCode(null);
    setAppliedRows(new Set());
    try {
      const label = INSTRUCTIONS.find((i) => i.id === instruction)?.label ?? instruction;
      const res = await fetch("/api/ai/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "bullets", bullets: source.bullets, instruction: label }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "AI request failed");
      setBulletSuggestions(body.result.rewritten);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      if (/consent/i.test(message)) setErrorCode("consent-required");
      else if (/not configured/i.test(message)) setErrorCode("no-provider");
    } finally {
      setBusy(null);
    }
  };

  const applyBullet = (rowId: number | "all") => {
    const source = sources.find((s) => s.key === sourceKey);
    if (!source || !bulletSuggestions) return;
    if (rowId === "all") {
      const next = source.bullets.map((b, i) => {
        const r = bulletSuggestions.find((x) => x.id === i);
        return r ? r.text : b;
      });
      source.apply(next);
      setBulletSuggestions(null);
      setAppliedRows(new Set());
      return;
    }
    const r = bulletSuggestions.find((x) => x.id === rowId);
    if (!r) return;
    source.apply(source.bullets.map((b, i) => (i === rowId ? r.text : b)));
    setAppliedRows((s) => new Set(s).add(rowId));
  };

  return (
    <div className="space-y-5">
      {error && (
        <Alert variant="destructive">
          <p className="font-medium">AI request failed — nothing was changed.</p>
          <p className="mt-1">{error}</p>
          {errorCode === "consent-required" && (
            <Button asChild variant="outline" size="sm" className="mt-2">
              <a href="/settings">Review privacy consent in Settings</a>
            </Button>
          )}
          {errorCode === "no-provider" && (
            <Button asChild variant="outline" size="sm" className="mt-2">
              <a href="/settings">See AI setup instructions</a>
            </Button>
          )}
        </Alert>
      )}

      {aiConfigured === false && (
        <Alert>
          <p className="font-medium">No AI provider configured.</p>
          <p className="mt-1 text-muted-foreground">
            These tools need an AI provider (Ollama and Google Gemini have free options). Everything else in the
            Resume Studio works without AI. Setup instructions are in Settings → AI provider.
          </p>
        </Alert>
      )}

      {/* Improve summary */}
      <div className="rounded-md border p-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Improve professional summary</p>
          <Button size="sm" onClick={runSummary} disabled={busy !== null || !summaryText.trim()}>
            {busy === "summary" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
            )}
            Suggest rewrite
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Current: {summaryText.trim() ? `${summaryText.slice(0, 120)}…` : "(empty — write a draft first)"}
        </p>

        {summarySuggestion !== null && (
          <div className="mt-3 space-y-2 rounded border bg-background p-2">
            <div className="flex items-center justify-between">
              <Badge variant="info">AI suggestion — review before applying</Badge>
              <div className="flex gap-1">
                <Button size="sm" variant="success" onClick={applySummary}>
                  <Check className="h-3.5 w-3.5" aria-hidden /> Apply
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSummarySuggestion(null)}>
                  <X className="h-3.5 w-3.5" aria-hidden /> Dismiss
                </Button>
              </div>
            </div>
            <Textarea
              rows={4}
              value={summarySuggestion}
              onChange={(e) => setSummarySuggestion(e.target.value)}
              aria-label="Suggested summary (editable before applying)"
            />
            {summaryNotes && <p className="text-xs text-muted-foreground">Note: {summaryNotes}</p>}
          </div>
        )}
      </div>

      {/* Rewrite bullets */}
      <div className="rounded-md border p-3">
        <p className="text-sm font-medium">Rewrite bullet points</p>
        <div className="mt-2 space-y-2">
          <div className="space-y-1">
            <Label>Which bullets?</Label>
            <Select value={sourceKey} onValueChange={setSourceKey}>
              <SelectTrigger>
                <SelectValue placeholder={sources.length ? "Choose an entry" : "No bullets found in the resume"} />
              </SelectTrigger>
              <SelectContent>
                {sources.map((s) => (
                  <SelectItem key={s.key} value={s.key}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Instruction</Label>
            <Select value={instruction} onValueChange={setInstruction}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INSTRUCTIONS.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" onClick={runBullets} disabled={busy !== null || !sourceKey}>
            {busy === "bullets" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
            )}
            Suggest rewrite
          </Button>
        </div>

        {bulletSuggestions && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between">
              <Badge variant="info">Review each suggestion — facts are never invented</Badge>
              <Button size="sm" variant="success" onClick={() => applyBullet("all")}>
                <Check className="h-3.5 w-3.5" aria-hidden /> Apply all
              </Button>
            </div>
            {bulletSuggestions.map((row) => (
              <div key={row.id} className="rounded border bg-background p-2">
                <p className="text-xs text-muted-foreground line-through">
                  {sources.find((s) => s.key === sourceKey)?.bullets[row.id] ?? ""}
                </p>
                <Textarea
                  rows={2}
                  value={row.text}
                  className="mt-1 text-xs"
                  aria-label={`Suggested bullet ${row.id + 1}`}
                  onChange={(e) =>
                    setBulletSuggestions((rows) =>
                      rows ? rows.map((r) => (r.id === row.id ? { ...r, text: e.target.value } : r)) : rows
                    )
                  }
                />
                {row.notes && <p className="mt-1 text-[11px] italic text-muted-foreground">{row.notes}</p>}
                <div className="mt-1 flex gap-1">
                  <Button
                    size="sm"
                    variant={appliedRows.has(row.id) ? "secondary" : "success"}
                    disabled={appliedRows.has(row.id)}
                    onClick={() => applyBullet(row.id)}
                  >
                    <Check className="h-3 w-3" aria-hidden />
                    {appliedRows.has(row.id) ? "Applied" : "Apply"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[11px] text-muted-foreground">
        AI suggestions are generated from your own content. CareerForge never fabricates experience,
        certifications, or numbers — if a suggestion needs a metric you have not provided, it will say so
        instead of inventing one.
      </p>
    </div>
  );
}

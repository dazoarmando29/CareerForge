"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  KeyRound,
  Loader2,
  Shield,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Switch,
} from "@/components/ui/primitives";

interface AiStatus {
  provider: string;
  fallback: string;
  configured: boolean;
  model: string | null;
  providerLabel: string | null;
  setupHint: string | null;
  free: boolean;
  timeoutMs: number;
  maxRetries: number;
  budgetUsd: number;
  searchProvider: string;
  searchConfigured: boolean;
}

interface SettingsData {
  settings: {
    theme: string;
    language: string;
    redactContactInfo: boolean;
    aiModelOverride: string | null;
    monthlyBudgetUsd: number;
    demoMode: boolean;
  };
  privacy: { aiConsent: boolean; aiConsentAt: number | null };
  ai: AiStatus;
}

export function SettingsView() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () =>
    fetch("/api/settings")
      .then((r) => r.json())
      .then((body) => setData(body as SettingsData))
      .catch((e) => setError(String(e)));

  useEffect(() => {
    load();
  }, []);

  const update = async (patch: Partial<SettingsData["settings"]> & { aiConsent?: boolean }) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Update failed");
      setData(body as SettingsData);
      setNotice("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import", backup }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Import failed");
      setNotice(body.message ?? "Backup restored.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const deleteAll = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Delete failed");
      setNotice(body.message);
      setDeleteOpen(false);
      setDeleteConfirm("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="skeleton h-32 w-full" />
        <div className="skeleton h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      {notice && (
        <Alert variant="success">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4" aria-hidden /> {notice}
          </span>
        </Alert>
      )}

      {/* AI provider */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" aria-hidden />
            AI provider
          </CardTitle>
          <CardDescription>
            API keys live in your <code>.env</code> file on the server only — they are never stored in or sent to
            the browser. Everything except AI-assisted tools works fully offline.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {data.ai.configured ? (
              <>
                <Badge variant="success">Configured</Badge>
                <span className="text-sm">
                  {data.ai.providerLabel} · <code className="text-xs">{data.ai.model}</code>
                </span>
                {data.ai.free && <Badge variant="info">Free / local option</Badge>}
              </>
            ) : (
              <>
                <Badge variant="warning">Not configured</Badge>
                <span className="text-sm text-muted-foreground">
                  AI tools are disabled. Resume Studio, exports, and the Job Tracker work without AI.
                </span>
              </>
            )}
          </div>

          <Alert>
            <p className="font-medium">Setup</p>
            <p className="mt-1 text-muted-foreground">{data.ai.setupHint}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              <li>
                <strong>Free:</strong> Ollama (fully local — <code>AI_PROVIDER=ollama</code>), Google Gemini free
                tier (<code>AI_PROVIDER=gemini</code>), OpenRouter free models (<code>AI_PROVIDER=openrouter</code>).
              </li>
              <li>
                <strong>Paid:</strong> OpenAI (<code>AI_PROVIDER=openai</code>), Anthropic Claude
                (<code>AI_PROVIDER=claude</code>).
              </li>
              <li>
                Change models via <code>OPENAI_MODEL</code>, <code>GEMINI_MODEL</code>, etc. Restart the dev
                server after editing <code>.env</code>.
              </li>
            </ul>
          </Alert>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Request timeout</p>
              <p className="text-sm">{Math.round(data.ai.timeoutMs / 1000)}s (env: AI_TIMEOUT_MS)</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Retries with backoff</p>
              <p className="text-sm">{data.ai.maxRetries} (env: AI_MAX_RETRIES)</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Monthly spending limit</p>
              <p className="text-sm">USD {data.ai.budgetUsd.toFixed(2)} (env: AI_MONTHLY_BUDGET_USD)</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Web research provider</p>
              <p className="text-sm">
                {data.ai.searchConfigured ? data.ai.searchProvider : "not configured (Phase 2 feature)"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI usage & spending */}
      <UsageCard />

      {/* Privacy */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" aria-hidden />
            Privacy & consent
          </CardTitle>
          <CardDescription>
            Your data stays in the local database on this computer. These controls decide what may leave it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="consent" className="text-sm font-medium">
                Allow sending resume content to my configured AI provider
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Required before any AI analysis or rewriting of resume text. What is sent: the resume text (and job
                description if provided) for the specific action you trigger. Nothing is sent automatically. With
                Ollama, processing stays on your computer.
              </p>
            </div>
            <Switch
              id="consent"
              checked={data.privacy.aiConsent}
              disabled={busy}
              onCheckedChange={(v) => update({ aiConsent: v })}
            />
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="redact" className="text-sm font-medium">
                Redact contact information before AI analysis
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Your name, email, phone number, and profile links are replaced with placeholders like [EMAIL
                REDACTED] before text is sent to external AI providers.
              </p>
            </div>
            <Switch
              id="redact"
              checked={data.settings.redactContactInfo}
              disabled={busy}
              onCheckedChange={(v) => update({ redactContactInfo: v })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Preferences</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="budget">Monthly AI spending limit (USD)</Label>
            <Input
              id="budget"
              type="number"
              min={0}
              max={10000}
              value={data.settings.monthlyBudgetUsd}
              onChange={(e) => setData({ ...data, settings: { ...data.settings, monthlyBudgetUsd: Number(e.target.value) } })}
            />
            <Button size="sm" variant="outline" disabled={busy} onClick={() => update({ monthlyBudgetUsd: data.settings.monthlyBudgetUsd })}>
              Save limit
            </Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="language">Explanation language</Label>
            <select
              id="language"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm"
              value={data.settings.language}
              onChange={(e) => update({ language: e.target.value })}
            >
              <option value="en">English</option>
              <option value="fil">Filipino</option>
              <option value="taglish">Taglish</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Data management */}
      <Card>
        <CardHeader>
          <CardTitle>Data management</CardTitle>
          <CardDescription>
            Full backup, restore, and permanent deletion of everything stored locally.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <a href="/api/data?mode=export" download>
                <Download className="h-4 w-4" aria-hidden /> Export all data (JSON)
              </a>
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
              Import backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importBackup(f);
                e.target.value = "";
              }}
            />
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" aria-hidden /> Delete all data
            </Button>
          </div>
          <Alert variant="warning">
            <span className="inline-flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Importing a backup replaces the current data. Deleting all data is permanent. Export first if you
                are unsure.
              </span>
            </span>
          </Alert>
        </CardContent>
      </Card>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete all data permanently?</DialogTitle>
            <DialogDescription>
              This removes your profile, resumes, versions, analyses, and job applications from the local database.
              It cannot be undone. Type <strong>DELETE</strong> to confirm.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="DELETE"
            aria-label="Type DELETE to confirm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deleteConfirm !== "DELETE" || busy} onClick={deleteAll}>
              <Trash2 className="h-4 w-4" aria-hidden /> Delete permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// AI usage & spending monitor (spec §27: API usage monitoring + spending limits)
// ---------------------------------------------------------------------------

interface UsageData {
  month: {
    requests: number;
    ok: number;
    cached: number;
    errors: number;
    promptTokens: number;
    completionTokens: number;
    costUsd: number;
    avgDurationMs: number;
  };
  budget: { limitUsd: number; spentUsd: number; pct: number };
  byFeature: Array<{ feature: string; calls: number; tokens: number; errors: number }>;
  recent: Array<{
    id: number;
    provider: string;
    model: string | null;
    feature: string;
    status: string;
    costUsd: number;
    durationMs: number;
    createdAt: number;
  }>;
  note: string;
}

function UsageCard() {
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/ai/usage")
      .then((r) => r.json())
      .then((body) => {
        if (body.error) throw new Error(body.error);
        setUsage(body as UsageData);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" aria-hidden />
          AI usage this month
        </CardTitle>
        <CardDescription>
          Every AI request is logged with tokens, cost, and duration (never content). New AI calls stop
          automatically at your monthly limit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <Alert variant="destructive">{error}</Alert>}
        {!usage && !error && <div className="skeleton h-24 w-full" aria-busy="true" />}
        {usage && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Requests</p>
                <p className="text-xl font-semibold tabular-nums">{usage.month.requests}</p>
                <p className="text-[11px] text-muted-foreground">
                  {usage.month.ok} ok · {usage.month.cached} cached · {usage.month.errors} errors
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Tokens</p>
                <p className="text-xl font-semibold tabular-nums">
                  {(usage.month.promptTokens + usage.month.completionTokens).toLocaleString()}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {usage.month.promptTokens.toLocaleString()} in / {usage.month.completionTokens.toLocaleString()} out
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Cost (reported)</p>
                <p className="text-xl font-semibold tabular-nums">${usage.month.costUsd.toFixed(2)}</p>
                <p className="text-[11px] text-muted-foreground">of ${usage.budget.limitUsd.toFixed(2)} limit</p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Avg duration</p>
                <p className="text-xl font-semibold tabular-nums">{(usage.month.avgDurationMs / 1000).toFixed(1)}s</p>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Monthly budget used</span>
                <span className="tabular-nums">{usage.budget.pct}%</span>
              </div>
              <Progress
                value={usage.budget.pct}
                indicatorClassName={usage.budget.pct >= 90 ? "bg-destructive" : usage.budget.pct >= 60 ? "bg-warning" : undefined}
              />
            </div>

            {usage.byFeature.length > 0 && (
              <div>
                <p className="section-title mb-1.5">By feature</p>
                <ul className="space-y-1">
                  {usage.byFeature.map((f) => (
                    <li key={f.feature} className="flex items-center justify-between rounded border px-3 py-1.5 text-sm">
                      <span>{f.feature}</span>
                      <span className="text-xs text-muted-foreground">
                        {f.calls} call{f.calls === 1 ? "" : "s"} · {f.tokens.toLocaleString()} tokens
                        {f.errors > 0 ? ` · ${f.errors} error(s)` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {usage.recent.length > 0 && (
              <details className="rounded-md border px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium">Recent requests (metadata only)</summary>
                <ul className="mt-2 space-y-1">
                  {usage.recent.map((r) => (
                    <li key={r.id} className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>
                        {new Date(r.createdAt).toLocaleString("en-PH")} · {r.feature} · {r.provider}
                        {r.model ? ` (${r.model})` : ""}
                      </span>
                      <Badge variant={r.status === "error" ? "destructive" : r.status === "cached" ? "secondary" : "success"}>
                        {r.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <p className="text-xs text-muted-foreground">{usage.note}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

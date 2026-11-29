"use client";

/**
 * Coding & SQL Playground (PROJECT_SPEC §14).
 * JavaScript runs in an isolated Web Worker (browser-only, terminated on
 * timeout); SQL runs in sql.js (WASM) in the browser. The application server
 * NEVER executes user code.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Eye,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Terminal,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import {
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
import { JS_CHALLENGES, type JsChallenge } from "@/lib/coding/challenges";
import { SQL_CHALLENGES, allDatasets, DATASETS_BY_ID } from "@/lib/coding/datasets";
import { runJsChallenge, type RunOutcome } from "@/lib/coding/run-js";

// ---------------------------------------------------------------------------
// Minimal syntax-highlighting editor (textarea over highlighted <pre>)
// ---------------------------------------------------------------------------

function highlight(code: string, lang: "javascript" | "sql"): string {
  const escaped = code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const patterns: Array<[RegExp, string]> =
    lang === "javascript"
      ? [
          [/\/\/[^\n]*/g, "comment"],
          [/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, "string"],
          [/\b(function|return|const|let|var|if|else|for|of|in|while|new|class|try|catch|throw|null|true|false|typeof|this)\b/g, "keyword"],
          [/\b\d+(\.\d+)?\b/g, "number"],
        ]
      : [
          [/--[^\n]*/g, "comment"],
          [/('(?:''|[^'])*')/g, "string"],
          [/\b(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|HAVING|COUNT|SUM|AVG|MIN|MAX|ROUND|COALESCE|DISTINCT|AS|AND|OR|NOT|NULL|IS|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|PRIMARY|KEY|INTEGER|TEXT|REAL|ASC|DESC|CASE|WHEN|THEN|ELSE|END|LIMIT)\b/gi, "keyword"],
          [/\b\d+(\.\d+)?\b/g, "number"],
        ];
  let out = escaped;
  // Protect strings/comments first by tokenizing in order.
  const tokens: Array<{ start: number; end: number; cls: string }> = [];
  for (const [re, cls] of patterns) {
    for (const m of out.matchAll(re)) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (!tokens.some((t) => start < t.end && end > t.start)) {
        tokens.push({ start, end, cls });
      }
    }
  }
  tokens.sort((a, b) => b.start - a.start);
  for (const token of tokens) {
    out =
      out.slice(0, token.start) +
      `<span class="tok-${token.cls}">` +
      out.slice(token.start, token.end) +
      "</span>" +
      out.slice(token.end);
  }
  return out;
}

function CodeEditor({
  value,
  onChange,
  lang,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  lang: "javascript" | "sql";
  label: string;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  return (
    <div className="relative overflow-hidden rounded-md border bg-[#0f172a] text-[#e2e8f0]">
      <pre
        ref={preRef}
        aria-hidden
        className="pointer-events-none m-0 overflow-auto p-3 font-mono text-[13px] leading-[1.5]"
        style={{ minHeight: 220 }}
        dangerouslySetInnerHTML={{ __html: highlight(value, lang) + "\n" }}
      />
      <textarea
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (preRef.current) {
            preRef.current.scrollTop = e.currentTarget.scrollTop;
            preRef.current.scrollLeft = e.currentTarget.scrollLeft;
          }
        }}
        spellCheck={false}
        className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-[13px] leading-[1.5] text-transparent caret-white outline-none"
      />
      <style jsx global>{`
        .tok-keyword { color: #93c5fd; }
        .tok-string { color: #86efac; }
        .tok-comment { color: #94a3b8; font-style: italic; }
        .tok-number { color: #fdba74; }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------
// JavaScript challenges tab
// ---------------------------------------------------------------------------

function JsChallengeView() {
  const [challengeId, setChallengeId] = useState(JS_CHALLENGES[0].id);
  const challenge: JsChallenge = JS_CHALLENGES.find((c) => c.id === challengeId) ?? JS_CHALLENGES[0];
  const [code, setCode] = useState(challenge.starterCode);
  const [hintLevel, setHintLevel] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [running, setRunning] = useState(false);
  const [saved, setSaved] = useState(false);
  const [history, setHistory] = useState<Array<{ challengeId: string; passed: boolean; createdAt: number }>>([]);

  useEffect(() => {
    setCode(challenge.starterCode);
    setHintLevel(0);
    setShowSolution(false);
    setOutcome(null);
    setSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeId]);

  useEffect(() => {
    fetch("/api/coding/submissions")
      .then((r) => r.json())
      .then((body) => setHistory(body.submissions ?? []))
      .catch(() => undefined);
  }, [outcome]);

  const run = async () => {
    setRunning(true);
    setSaved(false);
    const result = await runJsChallenge(challenge, code);
    setOutcome(result);
    setRunning(false);
  };

  const save = async () => {
    if (!outcome) return;
    await fetch("/api/coding/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challengeId: challenge.id,
        challengeType: "js",
        code,
        passed: outcome.ok,
        results: outcome.results,
      }),
    }).catch(() => undefined);
    setSaved(true);
  };

  return (
    <div className="space-y-4">
      <Alert>
        <span className="inline-flex items-start gap-2">
          <Terminal className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            Your code runs in an <strong>isolated browser sandbox</strong> (a web worker that is terminated if it
            runs longer than 3 seconds). It is never executed on the server and has no access to your data.
          </span>
        </span>
      </Alert>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={challengeId} onValueChange={setChallengeId}>
          <SelectTrigger aria-label="Choose a challenge" className="w-72">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {JS_CHALLENGES.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.id.toUpperCase()} · {c.title} ({c.difficulty})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Badge variant="outline">{challenge.topic}</Badge>
        <Badge variant={challenge.difficulty === "easy" ? "success" : challenge.difficulty === "medium" ? "warning" : "critical"}>
          {challenge.difficulty}
        </Badge>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{challenge.title}</CardTitle>
          <CardDescription className="whitespace-pre-wrap">{challenge.prompt}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <CodeEditor value={code} onChange={setCode} lang="javascript" label="JavaScript code editor" />

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={run} disabled={running}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              Run tests
            </Button>
            <Button variant="outline" onClick={() => setCode(challenge.starterCode)}>
              <RotateCcw className="h-4 w-4" aria-hidden /> Reset
            </Button>
            <Button variant="outline" onClick={() => setHintLevel((h) => Math.min(h + 1, challenge.hints.length))} disabled={hintLevel >= challenge.hints.length}>
              <Lightbulb className="h-4 w-4" aria-hidden /> Hint {hintLevel}/{challenge.hints.length}
            </Button>
            <Button variant="ghost" onClick={() => setShowSolution((s) => !s)}>
              <Eye className="h-4 w-4" aria-hidden /> {showSolution ? "Hide solution" : "Show solution"}
            </Button>
          </div>

          {hintLevel > 0 && (
            <ul className="space-y-1">
              {challenge.hints.slice(0, hintLevel).map((h, i) => (
                <li key={i} className="rounded border bg-background px-3 py-2 text-sm">
                  <strong>Hint {i + 1}:</strong> {h}
                </li>
              ))}
            </ul>
          )}

          {showSolution && (
            <div className="rounded-md border bg-background p-3">
              <p className="section-title mb-1.5">Official solution</p>
              <pre className="overflow-auto rounded bg-secondary p-3 font-mono text-xs">{challenge.solution}</pre>
              <p className="mt-1 text-xs text-muted-foreground">
                Study it, close it, and re-type your own version — copying alone teaches very little.
              </p>
            </div>
          )}

          {outcome && (
            <div className="space-y-2">
              {outcome.timedOut ? (
                <Alert variant="destructive">
                  Execution timed out — check for infinite loops (a loop that never reaches its end condition).
                </Alert>
              ) : outcome.runtimeError ? (
                <Alert variant="destructive">
                  <strong>Runtime error:</strong> {outcome.runtimeError}
                </Alert>
              ) : (
                <Alert variant={outcome.ok ? "success" : "warning"}>
                  <span className="inline-flex items-center gap-2">
                    {outcome.ok ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <AlertTriangle className="h-4 w-4" aria-hidden />}
                    {outcome.ok
                      ? `All ${outcome.results.length} tests passed in ${outcome.durationMs}ms — great work.`
                      : `${outcome.results.filter((r) => r.passed).length} of ${outcome.results.length} tests passed.`}
                  </span>
                </Alert>
              )}
              <ul className="space-y-1">
                {outcome.results.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 rounded border bg-background px-3 py-2 text-sm">
                    {r.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                    )}
                    <div>
                      <p className="font-medium">{r.label}</p>
                      <p className="text-xs text-muted-foreground">
                        expected <code>{r.expected}</code> · got <code>{r.actual}</code>
                        {r.error ? ` · ${r.error}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <Button variant="outline" size="sm" onClick={save} disabled={saved}>
                <Save className="h-3.5 w-3.5" aria-hidden /> {saved ? "Saved" : "Save to completion history"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Completion history</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {history.slice(0, 6).map((h, i) => (
                <li key={i} className="flex items-center justify-between rounded border px-3 py-1.5">
                  <span>{h.challengeId.toUpperCase()}</span>
                  <Badge variant={h.passed ? "success" : "outline"}>{h.passed ? "passed" : "attempted"}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SQL playground tab
// ---------------------------------------------------------------------------

interface SqlRunResult {
  columns: string[];
  rows: unknown[][];
  error: string | null;
  durationMs: number;
}

function SqlPlaygroundView() {
  const [datasetId, setDatasetId] = useState(allDatasets()[0].id);
  const [challengeId, setChallengeId] = useState<string>("none");
  const [sql, setSql] = useState("SELECT * FROM sqlite_master;");
  const [result, setResult] = useState<SqlRunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [dbReady, setDbReady] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const sqlRef = useRef<unknown>(null);

  const dataset = DATASETS_BY_ID[datasetId];
  const challenge = SQL_CHALLENGES.find((c) => c.id === challengeId) ?? null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const initSqlJs = (await import("sql.js")).default;
        const SQL = await initSqlJs({ locateFile: (file: string) => `/${file}` });
        if (!cancelled) {
          sqlRef.current = SQL;
          setDbReady(true);
        }
      } catch {
        if (!cancelled) setResult({ columns: [], rows: [], error: "Could not load the SQL engine (sql-wasm.wasm). Check that /sql-wasm.wasm is served.", durationMs: 0 });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const runQuery = async () => {
    if (!sqlRef.current) return;
    setRunning(true);
    const started = performance.now();
    try {
      const SQL = sqlRef.current as unknown as {
        Database: new (a?: unknown) => {
          run: (s: string) => void;
          exec: (s: string) => Array<{ columns: string[]; values: unknown[][] }>;
          close: () => void;
        };
      };
      const db = new SQL.Database();
      db.run(dataset.schema);
      const rows = db.exec(sql);
      db.close();
      if (rows.length === 0) {
        setResult({ columns: [], rows: [], error: null, durationMs: Math.round(performance.now() - started) });
      } else {
        setResult({
          columns: rows[0].columns,
          rows: rows[0].values,
          error: null,
          durationMs: Math.round(performance.now() - started),
        });
      }
    } catch (err) {
      setResult({
        columns: [],
        rows: [],
        error: String(err instanceof Error ? err.message : err).slice(0, 400),
        durationMs: Math.round(performance.now() - started),
      });
    } finally {
      setRunning(false);
    }
  };

  const matchesExpected = useMemo(() => {
    if (!challenge || !result || result.error) return null;
    const norm = (rows: unknown[][]) => rows.map((r) => JSON.stringify(r)).sort();
    const colsOk = [...result.columns].sort().join() === [...challenge.expectedColumns].sort().join();
    const rowsOk = norm(result.rows).join() === norm(challenge.expectedRows as unknown[][]).join();
    return colsOk && rowsOk;
  }, [challenge, result]);

  return (
    <div className="space-y-4">
      <Alert>
        <span className="inline-flex items-start gap-2">
          <Database className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            SQL runs in a <strong>browser sandbox</strong> (SQLite compiled to WebAssembly) against sample data
            that is recreated on every run. Nothing is executed on the server and your real data is not touched.
          </span>
        </span>
      </Alert>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={datasetId} onValueChange={(v) => { setDatasetId(v); setResult(null); }}>
          <SelectTrigger aria-label="Choose a sample database" className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {allDatasets().map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={challengeId} onValueChange={(v) => { setChallengeId(v); setHintLevel(0); setShowSolution(false); setResult(null); }}>
          <SelectTrigger aria-label="Choose a SQL challenge" className="w-72">
            <SelectValue placeholder="Practice challenge (optional)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No challenge (free practice)</SelectItem>
            {SQL_CHALLENGES.filter((c) => c.datasetId === datasetId).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.title} ({c.difficulty})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{dataset.title}</CardTitle>
          <CardDescription>{dataset.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {challenge && (
            <div className="rounded-md border bg-background p-3">
              <p className="text-sm font-medium">{challenge.prompt}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setHintLevel((h) => Math.min(h + 1, challenge.hints.length))} disabled={hintLevel >= challenge.hints.length}>
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden /> Hint {hintLevel}/{challenge.hints.length}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowSolution((s) => !s)}>
                  <Eye className="h-3.5 w-3.5" aria-hidden /> {showSolution ? "Hide solution" : "Show solution"}
                </Button>
              </div>
              {hintLevel > 0 && (
                <ul className="mt-2 space-y-1">
                  {challenge.hints.slice(0, hintLevel).map((h, i) => (
                    <li key={i} className="text-xs text-muted-foreground">
                      <strong>Hint {i + 1}:</strong> {h}
                    </li>
                  ))}
                </ul>
              )}
              {showSolution && (
                <pre className="mt-2 overflow-auto rounded bg-secondary p-2 font-mono text-xs">{challenge.solution}</pre>
              )}
            </div>
          )}

          <CodeEditor value={sql} onChange={setSql} lang="sql" label="SQL editor" />

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={runQuery} disabled={running || !dbReady}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
              Run query
            </Button>
            {dataset.starterQueries.map((sq) => (
              <Button key={sq.label} size="sm" variant="outline" onClick={() => setSql(sq.sql)}>
                {sq.label}
              </Button>
            ))}
          </div>

          {result && (
            <div className="space-y-2">
              {result.error ? (
                <Alert variant="destructive">
                  <strong>SQL error:</strong> {result.error}
                </Alert>
              ) : (
                <>
                  {challenge && matchesExpected != null && (
                    <Alert variant={matchesExpected ? "success" : "warning"}>
                      <span className="inline-flex items-center gap-2">
                        {matchesExpected ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <AlertTriangle className="h-4 w-4" aria-hidden />}
                        {matchesExpected
                          ? "Correct — your result matches the expected output."
                          : "Not yet — compare your result with the expected columns and rows."}
                      </span>
                    </Alert>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {result.rows.length} row(s) · {result.durationMs} ms
                  </p>
                  {result.columns.length > 0 ? (
                    <div className="max-h-80 overflow-auto rounded-md border">
                      <table className="w-full text-sm">
                        <thead className="bg-secondary">
                          <tr>
                            {result.columns.map((c) => (
                              <th key={c} className="px-3 py-1.5 text-left font-medium">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {result.rows.map((row, i) => (
                            <tr key={i} className="border-t">
                              {row.map((cell, j) => (
                                <td key={j} className="px-3 py-1.5">
                                  {cell === null ? <span className="italic text-muted-foreground">NULL</span> : String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">The query executed but returned no rows.</p>
                  )}
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <details className="rounded-md border bg-card">
        <summary className="cursor-pointer px-4 py-2 text-sm font-medium">
          Schema for “{dataset.title}” (click to view tables)
        </summary>
        <pre className="max-h-64 overflow-auto border-t px-4 py-3 text-xs">{dataset.schema}</pre>
      </details>
    </div>
  );
}

export function CodingPlaygroundView() {
  return (
    <Tabs defaultValue="js">
      <TabsList>
        <TabsTrigger value="js">
          <Terminal className="mr-1.5 h-3.5 w-3.5" aria-hidden /> JavaScript challenges
        </TabsTrigger>
        <TabsTrigger value="sql">
          <Database className="mr-1.5 h-3.5 w-3.5" aria-hidden /> SQL playground
        </TabsTrigger>
      </TabsList>
      <TabsContent value="js" className="mt-4">
        <JsChallengeView />
      </TabsContent>
      <TabsContent value="sql" className="mt-4">
        <SqlPlaygroundView />
      </TabsContent>
    </Tabs>
  );
}

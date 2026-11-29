/**
 * Sandboxed JavaScript challenge runner (PROJECT_SPEC §14).
 * User code executes ONLY inside a Web Worker in the user's browser:
 * - separate thread, terminated on timeout (execution time limit),
 * - no DOM access, no server involvement,
 * - deep-cloned test data in and results out.
 * The application server never executes user code.
 */
import type { JsChallenge } from "./challenges";

export interface TestResult {
  label: string;
  passed: boolean;
  actual: string;
  expected: string;
  error?: string;
}

export interface RunOutcome {
  ok: boolean;
  results: TestResult[];
  runtimeError: string | null;
  timedOut: boolean;
  durationMs: number;
}

const WORKER_SOURCE = `
self.onmessage = (event) => {
  const { code, functionName, tests, timeoutMs } = event.data;
  try {
    const factory = new Function(
      '"use strict";' + code + '; return typeof ' + functionName + ' === "function" ? ' + functionName + ' : null;'
    );
    const fn = factory();
    if (!fn) {
      self.postMessage({ error: "Function " + functionName + " was not defined. Keep the function name exactly as specified." });
      return;
    }
    const results = [];
    for (const test of tests) {
      const started = Date.now();
      try {
        const actual = fn(...test.args);
        results.push({
          label: test.label || JSON.stringify(test.args),
          actual: JSON.stringify(actual),
          expected: JSON.stringify(test.expected),
          passed: JSON.stringify(actual) === JSON.stringify(test.expected),
          durationMs: Date.now() - started,
        });
      } catch (err) {
        results.push({
          label: test.label || JSON.stringify(test.args),
          actual: "threw error",
          expected: JSON.stringify(test.expected),
          passed: false,
          error: String(err && err.message ? err.message : err).slice(0, 300),
          durationMs: Date.now() - started,
        });
      }
    }
    self.postMessage({ results });
  } catch (err) {
    self.postMessage({ error: String(err && err.message ? err.message : err).slice(0, 500) });
  }
};
`;

export function runJsChallenge(
  challenge: JsChallenge,
  code: string,
  timeoutMs = 3000
): Promise<RunOutcome> {
  const started = Date.now();
  return new Promise((resolve) => {
    const blob = new Blob([WORKER_SOURCE], { type: "text/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    let settled = false;

    const finish = (outcome: RunOutcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(url);
      resolve({ ...outcome, durationMs: Date.now() - started });
    };

    const timer = setTimeout(() => {
      finish({
        ok: false,
        results: [],
        runtimeError: null,
        timedOut: true,
        durationMs: timeoutMs,
      });
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        results?: Array<{
          label: string;
          passed: boolean;
          actual: string;
          expected: string;
          error?: string;
        }>;
        error?: string;
      };
      if (data.error) {
        finish({
          ok: false,
          results: [],
          runtimeError: data.error,
          timedOut: false,
          durationMs: Date.now() - started,
        });
        return;
      }
      const results: TestResult[] = (data.results ?? []).map((r) => ({
        label: r.label,
        passed: r.passed,
        actual: r.actual,
        expected: r.expected,
        error: r.error,
      }));
      finish({
        ok: results.length > 0 && results.every((r) => r.passed),
        results,
        runtimeError: null,
        timedOut: false,
        durationMs: Date.now() - started,
      });
    };

    worker.onerror = (err) => {
      finish({
        ok: false,
        results: [],
        runtimeError: String(err.message ?? "Runtime error").slice(0, 500),
        timedOut: false,
        durationMs: Date.now() - started,
      });
    };

    worker.postMessage({
      code,
      functionName: challenge.functionName,
      tests: challenge.tests.map((t) => ({ args: t.args, expected: t.expected, label: t.label })),
      timeoutMs,
    });
  });
}

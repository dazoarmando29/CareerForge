/**
 * Content validation: every challenge's official solution must pass its own
 * tests (JS run in-process; SQL executed against the sample databases with
 * sql.js). This keeps the challenge content honestly correct.
 */
import { describe, expect, it } from "vitest";
import initSqlJs from "sql.js";
import fs from "node:fs";
import path from "node:path";
import { JS_CHALLENGES } from "@/lib/coding/challenges";
import { SQL_CHALLENGES, DATASETS_BY_ID, allDatasets } from "@/lib/coding/datasets";

describe("JavaScript challenge content", () => {
  for (const challenge of JS_CHALLENGES) {
    it(`${challenge.id} solution passes all its tests`, () => {
      const factory = new Function(
        `"use strict";${challenge.solution}; return ${challenge.functionName};`
      ) as () => (...args: unknown[]) => unknown;
      const fn = factory();
      for (const test of challenge.tests) {
        expect(
          fn(...test.args),
          `${challenge.id} test "${test.label ?? ""}" failed`
        ).toEqual(test.expected);
      }
      expect(challenge.tests.length).toBeGreaterThanOrEqual(3);
    });

    it(`${challenge.id} starter code does NOT accidentally pass`, () => {
      const factory = new Function(
        `"use strict";${challenge.starterCode}; return typeof ${challenge.functionName} === "function" ? ${challenge.functionName} : null;`
      ) as () => ((...args: unknown[]) => unknown) | null;
      const fn = factory();
      if (!fn) return; // starter without a body is fine
      const anyPassing = challenge.tests.some((test) => {
        try {
          return JSON.stringify(fn(...test.args)) === JSON.stringify(test.expected);
        } catch {
          return false;
        }
      });
      expect(anyPassing).toBe(false);
    });
  }
});

describe("SQL challenge content", () => {
  for (const challenge of SQL_CHALLENGES) {
    it(`${challenge.id} solution returns the expected result`, async () => {
      const SQL = await initSqlJs({
        locateFile: (file: string) => path.join(process.cwd(), "public", file),
      });
      const dataset = DATASETS_BY_ID[challenge.datasetId];
      expect(dataset, `dataset ${challenge.datasetId} must exist`).toBeTruthy();

      const db = new SQL.Database();
      db.run(dataset.schema);
      const result = db.exec(challenge.solution);
      db.close();

      expect(result.length, "solution must return a result set").toBe(1);
      const { columns, values } = result[0];

      // Column set must match exactly (order-insensitive).
      expect([...columns].sort()).toEqual([...challenge.expectedColumns].sort());
      // Rows compared as multisets (order-insensitive).
      const norm = (rows: unknown[][]) =>
        rows.map((r) => JSON.stringify(r)).sort();
      expect(norm(values as unknown[][])).toEqual(norm(challenge.expectedRows));
    }, 30_000);
  }
});

describe("dataset integrity", () => {
  it("every dataset schema executes cleanly", async () => {
    const SQL = await initSqlJs({
      locateFile: (file: string) => path.join(process.cwd(), "public", file),
    });
    for (const dataset of allDatasets()) {
      const db = new SQL.Database();
      db.run(dataset.schema); // must not throw
      db.close();
    }
  }, 30_000);
});

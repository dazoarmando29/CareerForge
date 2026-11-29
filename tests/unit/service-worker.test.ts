/**
 * Contract tests for the service worker (public/sw.js).
 *
 * The worker is intentionally plain JS with no build step, so it cannot be
 * imported into Vitest like a module. Instead we read it as text and assert
 * the guarantees documented in PROJECT_SPEC §27 (offline access for saved
 * materials): stale-while-revalidate caching of same-origin GET responses,
 * hard exclusions for /api/data and non-GET requests, old-cache cleanup on
 * activate, and an offline fallback for navigations.
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const swSource = fs.readFileSync(
  path.join(process.cwd(), "public", "sw.js"),
  "utf8"
);

describe("service worker (public/sw.js) contract", () => {
  it("uses the versioned cache name and precaches the app shell on install", () => {
    expect(swSource).toContain('"careerforge-v1"');
    expect(swSource).toMatch(/addEventListener\("install"/);
    // The app shell ("/") is precached so the app opens offline.
    expect(swSource).toMatch(/const APP_SHELL\s*=\s*"\/"/);
    expect(swSource).toMatch(/cache\.add\(/);
    expect(swSource).toMatch(/self\.skipWaiting\(\)/);
  });

  it("serves cached responses stale-while-revalidate (cache.match + fetch-and-cache)", () => {
    expect(swSource).toMatch(/addEventListener\("fetch"/);
    expect(swSource).toMatch(/function staleWhileRevalidate/);
    // Read the cached copy...
    expect(swSource).toMatch(/cache\.match\(/);
    // ...while fetching in the background and refreshing the cache.
    expect(swSource).toMatch(/fetch\(request\)/);
    expect(swSource).toMatch(/cache\.put\(/);
  });

  it("never caches non-GET requests", () => {
    // The request guard bails out (pass-through) for anything but GET.
    expect(swSource).toMatch(/request\.method\s*!==\s*"GET"\s*\)\s*return false/);
    // The fetch listener passes unguarded requests straight to the network.
    expect(swSource).toMatch(/if\s*\(!shouldHandle\(request\)\)\s*return;/);
  });

  it("explicitly excludes /api/data (backup export) from caching", () => {
    expect(swSource).toContain('"/api/data"');
    // The exclusion must bail out of handling so it is never written to cache.
    expect(swSource).toMatch(
      /pathname\s*===\s*"\/api\/data"[\s\S]{0,160}?return false/
    );
  });

  it("passes cross-origin requests through untouched", () => {
    expect(swSource).toMatch(
      /url\.origin\s*!==\s*self\.location\.origin\s*\)\s*return false/
    );
  });

  it("deletes old cache versions on activate", () => {
    expect(swSource).toMatch(/addEventListener\("activate"/);
    expect(swSource).toMatch(/caches\s*\.keys\(\)/);
    // Every cache that is not the current CACHE_NAME is deleted.
    expect(swSource).toMatch(/!==\s*CACHE_NAME/);
    expect(swSource).toMatch(/caches\.delete\(/);
    expect(swSource).toMatch(/self\.clients\.claim\(\)/);
  });

  it("falls back to the cached app shell for offline navigations", () => {
    expect(swSource).toMatch(/request\.mode\s*===\s*"navigate"/);
    // handleNavigation falls back to cache.match(APP_SHELL) when nothing else
    // could answer, so the app still opens while offline.
    expect(swSource).toMatch(/async function handleNavigation/);
    expect(swSource).toMatch(/cache\.match\(APP_SHELL\)/);
  });
});

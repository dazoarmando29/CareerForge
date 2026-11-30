/**
 * Resume duplicate detection & cleanup (content fingerprinting).
 * Two resumes are duplicates when their CONTENT matches — titles and ids can
 * differ ("armando-resume" vs "Test Person — Resume" with the same body).
 */
import { createHash } from "node:crypto";
import type { ResumeDocument } from "@/types/resume";

/** Stable content fingerprint: normalized document JSON, title-independent.
 * Internal item/section ids are stripped — two imports of the same resume get
 * fresh random ids and must still fingerprint identically. */
export function resumeFingerprint(doc: ResumeDocument): string {
  const clean = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const stripIds = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(stripIds);
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (k === "id") continue;
        out[k] = stripIds(v);
      }
      return out;
    }
    return typeof value === "string" ? clean(value) : value;
  };
  const normalized = {
    contact: {
      fullName: clean(doc.contact.fullName),
      headline: clean(doc.contact.headline),
      email: clean(doc.contact.email),
      phone: clean(doc.contact.phone),
      location: clean(doc.contact.location),
      links: [...doc.contact.links]
        .map((l) => ({ label: clean(l.label), url: clean(l.url) }))
        .sort((a, b) => a.url.localeCompare(b.url)),
    },
    sections: [...doc.sections]
      .map((s) => ({
        type: s.type,
        visible: s.visible,
        title: clean(s.title),
        body: stripIds("text" in s ? { text: s.text } : { items: (s as { items: unknown[] }).items }),
      }))
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  };
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex").slice(0, 24);
}

export interface DedupeCandidate {
  id: number;
  title: string;
  fingerprint: string;
  isPrimary: boolean;
  updatedAt: number;
}

export interface DedupePlan {
  /** Resumes to KEEP (one per identical content group). */
  keep: DedupeCandidate[];
  /** Resumes to DELETE (older duplicates). */
  remove: DedupeCandidate[];
  /** Number of duplicate groups that were collapsed. */
  groupsCollapsed: number;
}

/**
 * Decide which resumes to keep when identical content appears multiple times:
 * prefer the primary copy, then the most recently updated. Pure — unit tested.
 */
export function planDedupe(rows: DedupeCandidate[]): DedupePlan {
  const groups = new Map<string, DedupeCandidate[]>();
  for (const row of rows) {
    const list = groups.get(row.fingerprint) ?? [];
    list.push(row);
    groups.set(row.fingerprint, list);
  }
  const keep: DedupeCandidate[] = [];
  const remove: DedupeCandidate[] = [];
  let groupsCollapsed = 0;
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => {
      if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
    keep.push(sorted[0]);
    if (sorted.length > 1) {
      groupsCollapsed += 1;
      remove.push(...sorted.slice(1));
    }
  }
  return { keep, remove, groupsCollapsed };
}

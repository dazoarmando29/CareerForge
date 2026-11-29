/**
 * Web research primitives (PROJECT_SPEC §10, §29):
 * - Configurable search providers (Tavily / Brave). No key = no search; the UI
 *   offers manual paste instead (never fake research).
 * - SSRF-guarded page fetching: http/https only, private/loopback addresses
 *   rejected after DNS resolution.
 * - ALL fetched content is returned as text and treated as UNTRUSTED DATA by
 *   every consumer (see lib/ai/prompts.ts wrapUntrusted).
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { searchProvider } from "@/lib/ai/config";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  publishedAt: string | null;
  provider: string;
}

export interface SearchOutcome {
  ok: boolean;
  provider: string;
  results: SearchResult[];
  error: string | null;
}

// ---------------------------------------------------------------------------
// SSRF protection
// ---------------------------------------------------------------------------

function isPrivateIp(ip: string): boolean {
  if (ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true; // IPv6 ULA/link-local
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!v4) return false;
  const [a, b] = [Number(v4[1]), Number(v4[2])];
  return (
    a === 10 ||
    a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    a === 0
  );
}

export async function assertSafeUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL. Please enter a full address starting with https://");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed.");
  }
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Internal addresses are not allowed.");
  }
  // Literal IP hosts
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Internal addresses are not allowed.");
    return url;
  }
  // Resolve DNS and reject private/loopback results (DNS-rebinding defense).
  try {
    const addresses = await lookup(host, { all: true });
    if (addresses.some((a) => isPrivateIp(a.address))) {
      throw new Error("Internal addresses are not allowed.");
    }
  } catch (err) {
    if (err instanceof Error && err.message === "Internal addresses are not allowed.") throw err;
    // DNS failure will surface in fetch; not a safety issue.
  }
  return url;
}

const FETCH_TIMEOUT_MS = 15_000;
const MAX_PAGE_BYTES = 500_000;

/** Fetch a page and return sanitized visible text (untrusted data). */
export async function fetchPageText(rawUrl: string): Promise<{ text: string; finalUrl: string }> {
  const url = await assertSafeUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "CareerForgeAI/0.1 (personal career research tool)" },
    });
    if (!res.ok) throw new Error(`The site returned HTTP ${res.status}. It may block automated access — use manual paste instead.`);
    const html = (await res.text()).slice(0, MAX_PAGE_BYTES * 2);
    return { text: htmlToText(html).slice(0, MAX_PAGE_BYTES), finalUrl: res.url || url.toString() };
  } finally {
    clearTimeout(timer);
  }
}

/** Minimal HTML → visible text: strips scripts/styles/tags, decodes basics. */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Search providers
// ---------------------------------------------------------------------------

export async function webSearch(query: string, maxResults = 8): Promise<SearchOutcome> {
  const config = searchProvider();
  if (config.name === "none" || !config.apiKey) {
    return {
      ok: false,
      provider: "none",
      results: [],
      error:
        "No web search provider is configured. Set SEARCH_PROVIDER=tavily (or brave) and its API key in .env, or paste company information manually.",
    };
  }
  try {
    if (config.name === "tavily") {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: config.apiKey,
          query,
          max_results: maxResults,
          include_answer: false,
        }),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      const body = (await res.json()) as { results?: Array<{ title: string; url: string; content: string }> };
      if (!res.ok) throw new Error(`Tavily returned HTTP ${res.status}`);
      return {
        ok: true,
        provider: "tavily",
        results: (body.results ?? []).slice(0, maxResults).map((r) => ({
          title: r.title ?? r.url,
          url: r.url,
          snippet: (r.content ?? "").slice(0, 400),
          publishedAt: null,
          provider: "tavily",
        })),
        error: null,
      };
    }
    // Brave
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.searchParams.set("q", query);
    url.searchParams.set("count", String(maxResults));
    const res = await fetch(url, {
      headers: { Accept: "application/json", "X-Subscription-Token": config.apiKey! },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const body = (await res.json()) as {
      web?: { results?: Array<{ title: string; url: string; description?: string; age?: string }> };
    };
    if (!res.ok) throw new Error(`Brave Search returned HTTP ${res.status}`);
    return {
      ok: true,
      provider: "brave",
      results: (body.web?.results ?? []).slice(0, maxResults).map((r) => ({
        title: r.title ?? r.url,
        url: r.url,
        snippet: (r.description ?? "").slice(0, 400),
        publishedAt: r.age ?? null,
        provider: "brave",
      })),
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      provider: config.name,
      results: [],
      error: `Search failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

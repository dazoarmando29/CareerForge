/**
 * Global middleware: security headers, API rate limiting, and the optional
 * APP_PASSWORD access gate (PROJECT_SPEC §29).
 *
 * Runs on the Edge runtime — NO Node-only imports (no `node:crypto` here).
 * HMAC + constant-time comparison use the Web Crypto API instead. The token
 * format must stay in sync with src/app/api/auth/route.ts.
 */
import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/security/rate-limit";

/** Paths that stay reachable without a session when APP_PASSWORD is set. */
const OPEN_PATH_PREFIXES = ["/login", "/api/auth", "/_next/", "/favicon"];

/** AI-expensive routes get a much stricter limit than the rest of the API. */
const AI_EXPENSIVE_PREFIXES = [
  "/api/ai",
  "/api/mentor",
  "/api/research",
  "/api/interviews/generate",
];

const AI_RATE_LIMIT = { max: 20, windowMs: 60_000 };
const API_RATE_LIMIT = { max: 300, windowMs: 60_000 };

const SESSION_COOKIE = "cf_session";

function withSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  // Microphone stays available for the in-app voice features.
  res.headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)");
  res.headers.set("X-DNS-Prefetch-Control", "off");
  return res;
}

/** First two path segments, e.g. "/api/resumes/123" -> "/api/resumes". */
function apiPathPrefix(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  return "/" + segments.slice(0, 2).join("/");
}

function rateLimitKeyFor(pathname: string, ip: string): { key: string; opts: { max: number; windowMs: number } } {
  const expensive = AI_EXPENSIVE_PREFIXES.find(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const prefix = expensive ?? apiPathPrefix(pathname);
  return {
    key: `${ip}|api:${prefix}`,
    opts: expensive ? AI_RATE_LIMIT : API_RATE_LIMIT,
  };
}

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Expected cf_session value: HMAC-SHA256(APP_PASSWORD) keyed by APP_SECRET.
 * Matches `createHmac("sha256", APP_SECRET).update(APP_PASSWORD).digest("hex")`
 * in src/app/api/auth/route.ts, but computed with Web Crypto for the Edge
 * runtime where node:crypto is unavailable.
 */
async function expectedSessionToken(appPassword: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(process.env.APP_SECRET ?? "careerforge"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(appPassword));
  return toHex(mac);
}

/** Constant-time string comparison (no node:crypto in the Edge runtime). */
function timingSafeEqualString(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < len; i++) {
    // Out-of-range charCodeAt is NaN -> 0 via `|| 0`; length mismatch is flagged above.
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function isOpenPath(pathname: string): boolean {
  return OPEN_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // --- Rate limiting (all /api/* routes, keyed by IP + path prefix) ---------
  // Applied before the auth gate so login attempts are throttled too.
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    const ip = req.ip ?? "local";
    const { key, opts } = rateLimitKeyFor(pathname, ip);
    const verdict = rateLimit(key, opts);
    if (!verdict.allowed) {
      const res = NextResponse.json(
        { error: "Rate limit exceeded — try again shortly." },
        { status: 429 }
      );
      res.headers.set("Retry-After", String(Math.max(1, Math.ceil(verdict.retryAfterMs / 1000))));
      return withSecurityHeaders(res);
    }
  }

  // --- Optional app password (shared machines / multi-user deployments) -----
  // When APP_PASSWORD is empty/unset everything is open (the documented local
  // single-user default). Otherwise every request outside the open paths needs
  // a valid cf_session cookie.
  const appPassword = process.env.APP_PASSWORD;
  if (appPassword && !isOpenPath(pathname)) {
    const token = req.cookies.get(SESSION_COOKIE)?.value ?? "";
    const expected = await expectedSessionToken(appPassword);
    const valid = token.length > 0 && timingSafeEqualString(token, expected);
    if (!valid) {
      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return withSecurityHeaders(
          NextResponse.json({ error: "Authentication required." }, { status: 401 })
        );
      }
      return withSecurityHeaders(NextResponse.redirect(new URL("/login", req.url)));
    }
  }

  return withSecurityHeaders(NextResponse.next());
}

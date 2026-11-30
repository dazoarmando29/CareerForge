import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/**
 * Optional app-password login (PROJECT_SPEC §29 access controls).
 *
 * - GET  -> { required: boolean } so the UI can show/hide the login form.
 * - POST { password }  -> verify against APP_PASSWORD, set the cf_session cookie.
 * - POST { logout: true } -> clear the cookie.
 *
 * The cookie value is HMAC-SHA256(APP_PASSWORD) keyed by APP_SECRET. The
 * middleware recomputes the same value with the Web Crypto API (Edge runtime);
 * keep both implementations in sync.
 */

const SESSION_COOKIE = "cf_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const loginSchema = z.object({
  password: z.string().min(1).max(512),
});

function appPassword(): string {
  return process.env.APP_PASSWORD ?? "";
}

function sessionToken(password: string): string {
  return createHmac("sha256", process.env.APP_SECRET ?? "careerforge")
    .update(password)
    .digest("hex");
}

/** Timing-safe password comparison over fixed-length digests. */
function passwordsMatch(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export async function GET() {
  try {
    return NextResponse.json({ required: appPassword().length > 0 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const isLogout = Boolean(
      body && typeof body === "object" && (body as { logout?: unknown }).logout === true
    );
    const expected = appPassword();

    if (isLogout) {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION_COOKIE, "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return res;
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }

    if (!expected) {
      // Honest state: nothing to verify against — the app is open by default.
      return NextResponse.json(
        {
          error:
            "No app password is set — the app is open. Set APP_PASSWORD in the environment to require a password.",
        },
        { status: 400 }
      );
    }

    if (!passwordsMatch(parsed.data.password, expected)) {
      return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, sessionToken(expected), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    return res;
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

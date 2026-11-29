import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { improveSummary, rewriteBullets } from "@/lib/ai/jobs";
import { AiJobError } from "@/lib/ai/runner";

export const runtime = "nodejs";
export const maxDuration = 90;

const rewriteSchema = z.object({
  mode: z.enum(["bullets", "summary"]),
  bullets: z.array(z.string().max(1000)).max(12).optional(),
  instruction: z.string().max(500).optional(),
  summary: z.string().max(3000).optional(),
  targetRole: z.string().max(200).nullable().optional(),
  skills: z.array(z.string().max(120)).optional(),
});

function errorStatus(code: string): number {
  switch (code) {
    case "consent-required":
      return 403;
    case "no-provider":
      return 503;
    case "budget-exceeded":
      return 402;
    case "rate-limited":
      return 429;
    default:
      return 502;
  }
}

/**
 * AI editing tools (spec §6). The caller MUST preview results and get user
 * approval before replacing content — this route only returns suggestions.
 * On failure it returns an explicit error; it never fabricates rewritten text.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = rewriteSchema.parse(body);

    if (input.mode === "bullets") {
      if (!input.bullets || input.bullets.length === 0) {
        return NextResponse.json({ error: "No bullet points provided." }, { status: 400 });
      }
      const result = await rewriteBullets(input.bullets, input.instruction ?? "Improve clarity and impact.");
      return NextResponse.json({ result });
    }

    const result = await improveSummary(
      input.summary ?? "",
      input.targetRole ?? null,
      input.skills ?? []
    );
    return NextResponse.json({ result });
  } catch (err) {
    if (err instanceof AiJobError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: errorStatus(err.code) });
    }
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `AI request failed: ${message}` }, { status: 500 });
  }
}

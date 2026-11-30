import { NextResponse } from "next/server";
import { aiStatusPublic } from "@/lib/ai/config";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/** Public-safe AI provider status (no secrets, spec §29). */
export async function GET() {
  return NextResponse.json({ ai: aiStatusPublic() });
}
